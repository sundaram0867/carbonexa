
import os
import json
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from google import genai

from ai_module.document_processor import process_document
from ai_module.data_analyzer import analyze_mining_data
from ai_module.rag.retriever import retrieve_relevant_chunks


# Load API key from CARBONEXA root directory
PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError("GEMINI_API_KEY not found in .env file.")

client = genai.Client(api_key=API_KEY)


def generate_mining_report(
    file_path,
    report_type="Mining Data Analysis",
    top_k=8
):
    """Generate an evidence-grounded mining report."""

    document = process_document(file_path)

    source_name = file_path.replace("\\", "/").split("/")[-1]

    analysis_summary = {}

    if isinstance(document, pd.DataFrame):
        analysis_summary = analyze_mining_data(document)

    query = (
        "Provide a comprehensive overview of the mining "
        "data, geological observations, measurements, "
        "production information and important findings."
    )

    retrieved_chunks = retrieve_relevant_chunks(
        file_path,
        query,
        top_k=top_k
    )

    if not retrieved_chunks:
        return {
            "status": "insufficient_evidence",
            "report_type": report_type,
            "report": "Insufficient document evidence to generate a report.",
            "sources": []
        }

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

    prompt = f"""
You are CARBONEXA, an AI-powered mining
and geological reporting assistant.

Generate a professional report of type:
{report_type}

Use ONLY the supplied document evidence and
data analysis.

REPORT STRUCTURE:

1. Executive Summary
2. Geological and Mining Data Overview
3. Key Measurements and Observations
4. Important Findings
5. Evidence and Source References
6. Missing Information and Limitations

STRICT RULES:

- Never invent measurements or observations.
- Do not assume missing information.
- Preserve measurement units.
- Distinguish observations from interpretations.
- Mention when evidence is insufficient.
- Do not present synthetic sample data as real mine data.
- Identify the source file and available page/row references.
- Keep the report professional and technically clear.

DATA ANALYSIS:
{analysis_text}

DOCUMENT EVIDENCE:
{evidence_text}

Generate the report in Markdown.
"""

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty report.")

    return {
        "status": "success",
        "report_type": report_type,
        "source_file": source_name,
        "report": response.text.strip(),
        "sources": evidence,
        "analysis_summary": analysis_summary
    }
