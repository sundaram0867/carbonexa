from ai_module.rag.rag_pipeline import ask_document


def test_rag_pipeline():
    test_cases = [
        (
            "ai_module/sample_mining_data.csv",
            "What is the coal thickness of Borehole B17?"
        ),
        (
            "ai_module/sample_mining_data.xlsx",
            "What is the coal thickness of Borehole B17?"
        ),
        (
            "ai_module/sample_scanned.pdf",
            "What information is in this mining report?"
        )
    ]

    for file_path, question in test_cases:
        print("\n" + "=" * 60)
        print("FILE:", file_path)
        print("QUESTION:", question)

        try:
            result = ask_document(file_path, question)

            print("ANSWER:", result["answer"])
            print("CONFIDENCE:", result["confidence"])
            print("EVIDENCE:", result["evidence"])

            print("STATUS: SUCCESS")

        except Exception as error:
            print("STATUS: FAILED")
            print("ERROR:", error)


if __name__ == "__main__":
    test_rag_pipeline()