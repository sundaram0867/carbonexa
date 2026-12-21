from ai_module.rag.retriever import retrieve_relevant_chunks
from ai_module.rag.answer_generator import generate_evidence_answer


def ask_document(file_path, question, top_k=3):
    """Run the complete document question-answering pipeline."""

    retrieved_chunks = retrieve_relevant_chunks(
        file_path,
        question,
        top_k
    )

    response = generate_evidence_answer(
        question,
        retrieved_chunks
    )

    return response