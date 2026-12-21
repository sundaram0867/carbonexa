from ai_module.ai_interface import run_ai_assistant

SOURCE_FILE = "ai_module/sample_mining_data.csv"

print("\nTEST 1: DATA ANALYSIS")
result = run_ai_assistant(SOURCE_FILE, "analyze")
print(result)

print("\nTEST 2: DOCUMENT QUESTION ANSWERING")
result = run_ai_assistant(
    SOURCE_FILE,
    "ask",
    "What is the coal thickness of Borehole B17?"
)
print(result)

print("\nTEST 3: REPORT GENERATION AND AUDITING")
result = run_ai_assistant(SOURCE_FILE, "report")
print("Status:", result["status"])

print("\nALL TESTS FINISHED")