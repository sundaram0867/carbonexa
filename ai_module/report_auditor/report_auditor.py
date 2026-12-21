
import re
import json
from pathlib import Path

from ai_module.document_processor import process_document
from ai_module.data_analyzer import analyze_mining_data


def extract_numbers(text):
    """Extract numerical values, excluding IDs such as B17."""
    pattern = (
        r"(?<![A-Za-z0-9])"
        r"[-+]?\d+(?:,\d{3})*(?:\.\d+)?"
        r"(?![A-Za-z0-9])"
    )
    return {
        number.replace(",", "")
        for number in re.findall(pattern, str(text))
    }


def audit_report(report_text, source_file):
    """
    Compare numerical claims in an AI report
    against the original source and data analysis.
    """

    source_path = Path(source_file)

    if not source_path.exists():
        raise FileNotFoundError(f"Source file not found: {source_file}")

    # Process original source document
    dataframe = process_document(str(source_path))

    if dataframe is None or not hasattr(dataframe, "to_string"):
        raise ValueError("Could not extract tabular source data.")

    # Generate calculated analysis
    analysis = analyze_mining_data(dataframe)

    source_text = dataframe.to_string(index=False)
    analysis_text = json.dumps(analysis, default=str)

    evidence_text = source_text + " " + analysis_text

    report_numbers = extract_numbers(report_text)
    evidence_numbers = extract_numbers(evidence_text)

    supported = sorted(
        report_numbers.intersection(evidence_numbers),
        key=float
    )

    unsupported = sorted(
        report_numbers - evidence_numbers,
        key=float
    )

    if unsupported:
        status = "WARNING"
    else:
        status = "PASSED"

    return {
        "status": status,
        "total_numerical_claims": len(report_numbers),
        "supported_values": supported,
        "unsupported_values": unsupported,
        "message": (
            "Some numerical claims need manual verification."
            if unsupported
            else "All extracted numerical values were found in the source or analysis."
        ),
        "note": (
            "This is a numerical consistency check, not a complete "
            "semantic audit. Derived values and contextual claims "
            "may require manual review."
        )
    }
