
import re
from pathlib import Path
from decimal import Decimal, InvalidOperation

import pandas as pd

from ai_module.document_processor import process_document
from ai_module.data_analyzer import analyze_mining_data


def extract_numbers(text):
    """Extract numerical values while ignoring structural numbering."""

    cleaned_lines = []

    for line in str(text).splitlines():

        if re.match(r"^\s*#{1,6}\s+", line):
            continue

        line = re.sub(r"^\s*\d+[.)]\s+", "", line)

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

        cleaned_lines.append(line)

    pattern = (
        r"(?<![A-Za-z0-9])"
        r"[-+]?\d+(?:,\d{3})*(?:\.\d+)?"
        r"(?![A-Za-z0-9])"
    )

    numbers = re.findall(pattern, " ".join(cleaned_lines))

    return {number.replace(",", "") for number in numbers}


def is_supported(value, evidence_values):
    """Check numerical values using precision-based tolerance."""

    try:
        report_value = Decimal(str(value))

        decimal_places = max(
            0,
            -report_value.as_tuple().exponent
        )

        tolerance = (
            Decimal("0.5") *
            Decimal("1").scaleb(-decimal_places)
        ) + Decimal("0.000000001")

        for evidence_value in evidence_values:

            actual_value = Decimal(str(evidence_value))

            if abs(report_value - actual_value) <= tolerance:
                return True

    except (InvalidOperation, ValueError, TypeError):
        return False

    return False


def extract_measurements(text):
    """Extract numerical measurements and their units."""

    cleaned_text = str(text)

    # Ignore percentile labels, not actual measurements.
    cleaned_text = re.sub(
        r"\b(?:25|75)\s*%\s*(?=at\b)",
        "",
        cleaned_text,
        flags=re.IGNORECASE
    )

    cleaned_text = re.sub(
        r"\(\s*50\s*%\s*\)",
        "",
        cleaned_text
    )

    pattern = (
        r"(?<![A-Za-z0-9])"
        r"(?P<value>[-+]?\d+(?:,\d{3})*(?:\.\d+)?)"
        r"\s*"
        r"(?P<unit>m3|m³|km2|km²|m²|"
        r"km|cm|mm|kg|tonnes?|tons?|hours?|days?|%|m|g)"
        r"(?![A-Za-z0-9])"
    )

    matches = re.finditer(
        pattern,
        cleaned_text,
        flags=re.IGNORECASE
    )

    measurements = set()

    for match in matches:

        value = match.group("value").replace(",", "")
        unit = match.group("unit").lower()

        measurements.add((value, unit))

    return sorted(
        measurements,
        key=lambda item: (item[1], float(item[0]))
    )


def get_unit_from_column(column_name):
    """Identify measurement units from source column names."""

    name = str(column_name).lower()

    unit_mapping = {
        "_km": "km",
        "_cm": "cm",
        "_mm": "mm",
        "_kg": "kg",
        "_tonnes": "tonnes",
        "_tons": "tons",
        "_m": "m",
        "_percent": "%",
        "_pct": "%"
    }

    for suffix, unit in unit_mapping.items():

        if name.endswith(suffix):
            return unit

    return None


def build_unit_evidence(dataframe):
    """Build unit-specific evidence from source data and statistics."""

    evidence = {}

    numeric_columns = dataframe.select_dtypes(
        include="number"
    )

    for column in numeric_columns.columns:

        unit = get_unit_from_column(column)

        if unit is None:
            continue

        evidence.setdefault(unit, set())

        for value in numeric_columns[column].dropna():
            evidence[unit].add(str(value))

        statistics = numeric_columns[column].describe()

        for value in statistics.dropna():
            evidence[unit].add(str(value))

    # Add data-completeness percentage when applicable.
    total_cells = dataframe.size

    if total_cells > 0:
        completeness = (
            dataframe.notna().sum().sum() / total_cells
        ) * 100

        evidence.setdefault("%", set()).add(str(completeness))

    return evidence


def audit_report(report_text, source_file):
    """Audit report numerical claims against source evidence."""

    source_path = Path(source_file)

    if not source_path.exists():
        raise FileNotFoundError(
            f"Source file not found: {source_file}"
        )

    if not report_text or not str(report_text).strip():
        raise ValueError("Report text cannot be empty.")

    # STEP 1: PROCESS SOURCE DOCUMENT
    dataframe = process_document(str(source_path))

    if not isinstance(dataframe, pd.DataFrame):
        raise ValueError(
            "Could not extract tabular source data."
        )

    if dataframe.empty:
        raise ValueError(
            "Source document contains no records."
        )

    analysis = analyze_mining_data(dataframe)

    # STEP 2: PREPARE NUMERICAL EVIDENCE
    source_text = dataframe.to_string(index=False)

    statistics_text = dataframe.describe().to_string()

    evidence_text = (
        source_text + " " +
        statistics_text + " " +
        str(analysis)
    )

    report_numbers = extract_numbers(report_text)

    evidence_numbers = extract_numbers(evidence_text)

    supported = []
    unsupported = []

    for value in sorted(report_numbers, key=float):

        if is_supported(value, evidence_numbers):
            supported.append(value)

        else:
            unsupported.append(value)

    # STEP 3: UNIT-AWARE MEASUREMENT VALIDATION
    report_measurements = extract_measurements(report_text)

    unit_evidence = build_unit_evidence(dataframe)

    supported_measurements = []
    unsupported_measurements = []

    for value, unit in report_measurements:

        available_values = unit_evidence.get(unit, set())

        measurement = {
            "value": value,
            "unit": unit
        }

        if is_supported(value, available_values):
            supported_measurements.append(measurement)

        else:
            unsupported_measurements.append(measurement)

    # STEP 4: DETERMINE AUDIT STATUS
    unsupported_count = len(unsupported)

    unsupported_measurement_count = len(
        unsupported_measurements
    )

    if unsupported_count == 0 and unsupported_measurement_count == 0:

        status = "PASSED"
        severity = "LOW"

    elif len(supported) > 0:

        status = "WARNING"
        severity = "MEDIUM"

    else:

        status = "FAILED"
        severity = "HIGH"

    # STEP 5: RETURN AUDIT RESULTS
    return {

        "status": status,

        "severity": severity,

        "source_file": source_path.name,

        "total_numerical_claims": len(report_numbers),

        "supported_count": len(supported),

        "unsupported_count": unsupported_count,

        "supported_values": supported,

        "unsupported_values": unsupported,

        "total_measurements": len(report_measurements),

        "supported_measurements": supported_measurements,

        "unsupported_measurements": unsupported_measurements,

        "data_quality": {
            "total_records": len(dataframe),
            "total_columns": len(dataframe.columns),
            "missing_values": (
                dataframe.isnull().sum().to_dict()
            )
        },

        "message": (
            "All extracted numerical claims and recognized "
            "measurements matched the source evidence."
            if status == "PASSED"
            else
            "Some numerical claims or measurements need "
            "manual verification."
        ),

        "note": (
            "This auditor checks numerical and recognized "
            "unit consistency. It does not guarantee semantic "
            "correctness or geological validity."
        )
    }
