
from ai_module.report_auditor.report_auditor import audit_report


sample_report = """
CARBONEXA Mining Report

Total boreholes: 4
Average coal thickness: 4.1 meters
Borehole B17 coal thickness: 4.5 meters
Coal thickness of B17 is 9.8 meters.
"""

source_file = "ai_module/sample_mining_data.csv"

result = audit_report(sample_report, source_file)

print("\nCARBONEXA - AI REPORT AUDITOR")
print("=" * 45)

for key, value in result.items():
    print(f"{key}: {value}")
