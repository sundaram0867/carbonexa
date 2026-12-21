
from ai_module.report_generation.report_generator import (
    generate_mining_report
)


def test_report_generation():

    file_path = "ai_module/sample_mining_data.csv"

    print("=" * 60)
    print("CARBONEXA - AI REPORT GENERATION")
    print("=" * 60)

    result = generate_mining_report(
        file_path,
        report_type="Mining Data Analysis Report"
    )

    print("\nSTATUS:", result["status"])

    if result["status"] == "success":
        print("\nREPORT:")
        print(result["report"])

        print("\nSOURCE REFERENCES:")
        for source in result["sources"]:
            print(source)

        print("\nTEST: SUCCESS")

    else:
        print("\nREPORT:", result["report"])
        print("\nTEST: INSUFFICIENT EVIDENCE")


if __name__ == "__main__":
    test_report_generation()

