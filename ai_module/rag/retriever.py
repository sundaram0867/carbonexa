import pandas as pd

from ai_module.document_processor import process_document
from ai_module.rag.document_chunker import chunk_document
from ai_module.rag.vector_search import search_similar_chunks


def retrieve_relevant_chunks(file_path, query, top_k=3):
    """Retrieve relevant evidence from documents and spreadsheets."""

    document = process_document(file_path)

    source_name = file_path.replace("\\", "/").split("/")[-1]

    if isinstance(document, pd.DataFrame):
        chunks = []

        for index, row in document.iterrows():
            row_text = ", ".join(
                f"{column}: {value}"
                for column, value in row.items()
            )

            chunks.append({
                "chunk_id": index + 1,
                "source": source_name,
                "page": None,
                "row": index + 1,
                "text": row_text
            })

    else:
        chunks = chunk_document(document, source_name)

    return search_similar_chunks(
        query,
        chunks,
        top_k=top_k
    )