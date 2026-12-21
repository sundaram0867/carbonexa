
from ai_module.report_generation.report_generator import (
    generate_mining_report
)

from ai_module.report_auditor.report_auditor import (
    audit_report
)


def run_report_workflow(source_file):
    """Generate a mining report and automatically audit it."""

    print("\nSTEP 1: Generating mining report...")

    generation_result = generate_mining_report(source_file)

    if generation_result.get("status") != "success":
        return {
            "status": "GENERATION_FAILED",
            "generation": generation_result
        }

    report_text = generation_result.get("report")

    if not report_text:
        return {
            "status": "GENERATION_FAILED",
            "message": "Report generation returned no report."
        }

    print("Report generated successfully.")

    print("\nSTEP 2: Auditing generated report...")

    audit_result = audit_report(
        report_text=report_text,
        source_file=source_file
    )

    print("Report audit completed.")

    overall_status = (
        "COMPLETED_WITH_WARNINGS"
        if audit_result["status"] == "WARNING"
        else "COMPLETED"
    )

    return {
        "status": overall_status,
        "generated_report": report_text,
        "generation_details": {
            key: value
            for key, value in generation_result.items()
            if key != "report"
        },
        "audit_result": audit_result
    }
