
from ai_module.report_generation.report_generator import (
    generate_mining_report
)

source_file = "ai_module/sample_mining_data.csv"

report_types = [
    "Geological Report",
    "Mining Report",
    "Production Report",
    "Risk Report",
    "Management Summary"
]

for report_type in report_types:

    print("\n" + "=" * 60)
    print("TESTING:", report_type)
    print("=" * 60)

    result = generate_mining_report(
        source_file,
        report_type=report_type
    )

    print("STATUS:", result["status"])

    if result["status"] == "success":
        print(result["report"])
    else:
        print(result.get("message", result))
