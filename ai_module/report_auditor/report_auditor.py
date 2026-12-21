
import re
import json
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP

from ai_module.document_processor import process_document
from ai_module.data_analyzer import analyze_mining_data


def extract_numbers(text):
    """Extract numerical values while ignoring formatting references."""

    cleaned_lines = []

    for line in str(text).splitlines():

        if re.match(r"^\s*#{1,6}\s+", line):
            continue

        line = re.sub(
            r"\b(?:row|page)\s*[:#]?\s*\d+\b",
            "",
            line,
            flags=re.IGNORECASE
        )

        line = re.sub(
            r"\b\d+(?:st|nd|rd|th)\s+percentile\b",
            "",
            line,
            flags=re.IGNORECASE
        )

        line = re.sub(
            r"\(\s*\d+(?:\.\d+)?\s*%\s*\)",
            "",
            line
        )

        cleaned_lines.append(line)

    cleaned_text = " ".join(cleaned_lines)

    pattern = (
        r"(?<![A-Za-z0-9])"
        r"[-+]?\d+(?:,\d{3})*(?:\.\d+)?"
        r"(?![A-Za-z0-9])"
    )

    numbers = re.findall(pattern, cleaned_text)

    return {number.replace(",", "") for number in numbers}


def is_supported(value, evidence_values):
    """Check exact and rounded numerical matches."""

    report_value = Decimal(value)

    decimal_places = max(
        0,
        -report_value.as_tuple().exponent
    )

    precision = Decimal("1").scaleb(-decimal_places)

    rounded_report = report_value.quantize(
        precision,
        rounding=ROUND_HALF_UP
    )

    for evidence_value in evidence_values:

        actual_value = Decimal(evidence_value)

        rounded_evidence = actual_value.quantize(
            precision,
            rounding=ROUND_HALF_UP
        )

        if rounded_report == rounded_evidence:
            return True

    return False


def audit_report(report_text, source_file):
    """Audit report numbers against source data and calculated statistics."""

    source_path = Path(source_file)

    if not source_path.exists():
        raise FileNotFoundError(
            f"Source file not found: {source_file}"
        )

    dataframe = process_document(str(source_path))

    if dataframe is None or not hasattr(dataframe, "describe"):
        raise ValueError("Could not extract tabular source data.")

    analysis = analyze_mining_data(dataframe)

    source_text = dataframe.to_string(index=False)
    statistical_text = dataframe.describe().to_string()
    analysis_text = json.dumps(analysis, default=str)

    evidence_text = (
        source_text + " " +
        statistical_text + " " +
        analysis_text
    )

    report_numbers = extract_numbers(report_text)
    evidence_numbers = extract_numbers(evidence_text)

    supported = sorted(
        [
            value for value in report_numbers
            if is_supported(value, evidence_numbers)
        ],
        key=float
    )

    unsupported = sorted(
        [
            value for value in report_numbers
            if not is_supported(value, evidence_numbers)
        ],
        key=float
    )

    status = "WARNING" if unsupported else "PASSED"

    return {
        "status": status,
        "total_numerical_claims": len(report_numbers),
        "supported_values": supported,
        "unsupported_values": unsupported,
        "message": (
            "Some numerical claims need manual verification."
            if unsupported
            else "All extracted numerical values were found in the source or calculated statistics."
        ),
        "note": (
            "This checks numerical consistency only. "
            "Semantic claims and interpretations still require review."
        )
    }
