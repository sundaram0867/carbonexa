
import os
import json
import time
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from google import genai

from ai_module.document_processor import process_document
from ai_module.data_analyzer import analyze_mining_data
from ai_module.rag.retriever import retrieve_relevant_chunks


# ============================================================
# API CONFIGURATION
# ============================================================

PROJECT_ROOT = Path(__file__).resolve().parents[2]

load_dotenv(PROJECT_ROOT / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError(
        "GEMINI_API_KEY not found in .env file."
    )

client = genai.Client(api_key=API_KEY)


# ============================================================
# REPORT CONFIGURATIONS
# ============================================================

REPORT_TYPES = {

    "geological report": {
        "focus": (
            "Geological observations, boreholes, coal seams, "
            "depth measurements and geological data."
        ),
        "sections": [
            "Executive Summary",
            "Geological Data Overview",
            "Borehole and Coal Seam Observations",
            "Key Geological Measurements",
            "Evidence and Source References",
            "Missing Information and Limitations"
        ]
    },

    "mining report": {
        "focus": (
            "Mining measurements, mine data, coal thickness, "
            "locations and operational observations."
        ),
        "sections": [
            "Executive Summary",
            "Mining Data Overview",
            "Key Measurements and Observations",
            "Important Findings",
            "Evidence and Source References",
            "Missing Information and Limitations"
        ]
    },

    "production report": {
        "focus": (
            "Production quantities, production trends, "
            "period-wise comparisons and production data."
        ),
        "sections": [
            "Executive Summary",
            "Production Data Overview",
            "Production Measurements",
            "Trends and Observations",
            "Evidence and Source References",
            "Missing Information and Limitations"
        ]
    },

    "risk report": {
        "focus": (
            "Potential geological and mining-related concerns "
            "supported by the supplied evidence."
        ),
        "sections": [
            "Executive Summary",
            "Identified Potential Concerns",
            "Supporting Evidence",
            "Data Gaps and Uncertainties",
            "Verification Requirements",
            "Limitations"
        ]
    },

    "management summary": {
        "focus": (
            "A concise management-level summary of important "
            "measurements, findings and information gaps."
        ),
        "sections": [
            "Executive Summary",
            "Key Findings",
            "Important Measurements",
            "Operational Observations",
            "Evidence References",
            "Limitations and Pending Verification"
        ]
    }
}


# ============================================================
# RETRY HANDLING
# ============================================================

def retry_operation(operation, attempts=4):
    """
    Retry operations when temporary API or network errors occur.
    Uses exponential backoff.
    """

    for attempt in range(attempts):

        try:
            return operation()

        except Exception as error:

            message = str(error).lower()

            temporary_error = any(
                term in message
                for term in [
                    "503",
                    "unavailable",
                    "10060",
                    "timeout",
                    "connection",
                    "high demand",
                    "429",
                    "500",
                    "502",
                    "504"
                ]
            )

            if not temporary_error or attempt == attempts - 1:
                raise

            wait_time = 10 * (2 ** attempt)

            print(
                f"Temporary service issue. "
                f"Retry {attempt + 1}/{attempts - 1} "
                f"in {wait_time} seconds..."
            )

            time.sleep(wait_time)


# ============================================================
# MAIN REPORT GENERATOR
# ============================================================

def generate_mining_report(
    file_path,
    report_type="Mining Report",
    top_k=8
):
    """
    Generate an evidence-grounded CARBONEXA report.
    Supports five report types.
    """

    report_key = report_type.strip().lower()

    # Validate report type
    if report_key not in REPORT_TYPES:

        return {
            "status": "error",
            "message": (
                "Unsupported report type. Available types: "
                + ", ".join(REPORT_TYPES.keys())
            )
        }

    source_path = Path(file_path)

    # Validate source file
    if not source_path.exists():

        return {
            "status": "error",
            "message": f"Source file not found: {file_path}"
        }

    try:

        # ----------------------------------------------------
        # STEP 1: DOCUMENT PROCESSING
        # ----------------------------------------------------

        print("\nProcessing source document...")

        document = process_document(str(source_path))

        analysis_summary = {}

        if isinstance(document, pd.DataFrame):

            analysis_summary = analyze_mining_data(document)

        # ----------------------------------------------------
        # STEP 2: RETRIEVE RELEVANT EVIDENCE
        # ----------------------------------------------------

        print("Retrieving relevant evidence...")

        report_config = REPORT_TYPES[report_key]

        query = (
            f"Find information relevant to a {report_type}. "
            f"Focus on {report_config['focus']}"
        )

        retrieved_chunks = retry_operation(
            lambda: retrieve_relevant_chunks(
                str(source_path),
                query,
                top_k=top_k
            )
        )

        if not retrieved_chunks:

            return {
                "status": "insufficient_evidence",
                "report_type": report_type,
                "report": (
                    "Insufficient document evidence "
                    "to generate a reliable report."
                ),
                "sources": []
            }

        # ----------------------------------------------------
        # STEP 3: PREPARE EVIDENCE
        # ----------------------------------------------------

        evidence = []

        for chunk in retrieved_chunks:

            evidence.append({

                "source": chunk["source"],

                "page": chunk.get("page"),

                "row": chunk.get("row"),

                "content": chunk["text"],

                "similarity_score": round(
                    chunk["similarity_score"], 3
                )
            })

        evidence_text = "\n\n".join(

            f"Source: {item['source']}\n"
            f"Page: {item['page']}\n"
            f"Row: {item['row']}\n"
            f"Content: {item['content']}"

            for item in evidence
        )

        analysis_text = json.dumps(
            analysis_summary,
            indent=2,
            default=str
        )

        sections = "\n".join(

            f"{index + 1}. {section}"

            for index, section in enumerate(
                report_config["sections"]
            )
        )

        # ----------------------------------------------------
        # STEP 4: GENERATE REPORT PROMPT
        # ----------------------------------------------------

        prompt = f"""
You are CARBONEXA, an AI-powered geological
and mining reporting assistant.

Generate a professional {report_type}.

REPORT SECTIONS:
{sections}

REPORT FOCUS:
{report_config['focus']}

DATA ANALYSIS:
{analysis_text}

DOCUMENT EVIDENCE:
{evidence_text}

STRICT VALIDATION RULES:

1. Use only supplied evidence and data analysis.
2. Never invent measurements, dates or observations.
3. Preserve original measurement units.
4. Distinguish facts from interpretations.
5. Never create unsupported risk scores.
6. Mention missing or insufficient information.
7. Include available source, page and row references.
8. Never present synthetic data as real mine data.
9. Avoid unsupported operational recommendations.
10. Clearly mention limitations.

Generate a professional, technically clear report
in Markdown.
"""

        # ----------------------------------------------------
        # STEP 5: GEMINI REPORT GENERATION
        # ----------------------------------------------------

        print("Generating report using Gemini...")

        response = retry_operation(

            lambda: client.models.generate_content(

                model="gemini-3.5-flash-lite",

                contents=prompt
            )
        )

        if not response.text:

            raise RuntimeError(
                "Gemini returned an empty report."
            )

        report_text = response.text.strip()

        # ----------------------------------------------------
        # STEP 6: RETURN SUCCESS
        # ----------------------------------------------------

        print("Report generated successfully.")

        return {

            "status": "success",

            "report_type": report_type,

            "source_file": source_path.name,

            "report": report_text,

            "sources": evidence,

            "analysis_summary": analysis_summary
        }

    except Exception as error:

        # ----------------------------------------------------
        # STEP 7: HANDLE ERRORS
        # ----------------------------------------------------

        return {

            "status": "error",

            "report_type": report_type,

            "message": str(error)
        }


# ============================================================
# END OF REPORT GENERATOR
# ============================================================
