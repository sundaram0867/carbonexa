
from pathlib import Path

from ai_module.document_processor import process_document
from ai_module.data_analyzer import analyze_mining_data
from ai_module.rag.gemini_rag_pipeline import ask_document_with_gemini
from ai_module.report_workflow.workflow import run_report_workflow


def run_ai_assistant(file_path, task, question=None):
    """
    Unified entry point for CARBONEXA AI capabilities.
    """

    file_path = str(Path(file_path))

    if not Path(file_path).exists():
        return {
            "status": "error",
            "message": f"File not found: {file_path}"
        }

    try:
        if task == "analyze":
            data = process_document(file_path)
            result = analyze_mining_data(data)

            return {
                "status": "success",
                "task": "data_analysis",
                "result": result
            }

        elif task == "ask":
            if not question or not question.strip():
                return {
                    "status": "error",
                    "message": "Please provide a question."
                }

            result = ask_document_with_gemini(
                file_path,
                question
            )

            return {
                "status": "success",
                "task": "document_question_answering",
                "result": result
            }

        elif task == "report":
            result = run_report_workflow(file_path)

            return {
                "status": "success",
                "task": "report_generation_and_auditing",
                "result": result
            }

        else:
            return {
                "status": "error",
                "message": (
                    "Invalid task. Choose analyze, ask, or report."
                )
            }

    except Exception as error:
        return {
            "status": "error",
            "message": str(error)
        }
