
from ai_module.report_workflow.workflow import (
    run_report_workflow
)

source_file = "ai_module/sample_mining_data.csv"

result = run_report_workflow(source_file)

print("\n" + "=" * 55)
print("CARBONEXA - INTEGRATED AI REPORT WORKFLOW")
print("=" * 55)

print("\nWORKFLOW STATUS:")
print(result["status"])

if "generated_report" in result:
    print("\nGENERATED MINING REPORT:")
    print(result["generated_report"])

    print("\nAUDIT RESULTS:")
    for key, value in result["audit_result"].items():
        print(f"{key}: {value}")

else:
    print(result)
