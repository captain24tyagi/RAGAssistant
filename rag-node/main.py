import os
from dotenv import load_dotenv
from fastapi import FastAPI
import uvicorn
import logging
from googleapiclient.discovery import build
from google.oauth2 import service_account

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_chroma import Chroma

from langchain_core.runnables import RunnablePassthrough
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import PromptTemplate
from fastapi.middleware.cors import CORSMiddleware


# ---------------- LOGGING ----------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------- LOAD ENV ----------------
load_dotenv()

MODEL = "gpt-4o-mini"
DB_NAME = "vector_db"
SERVICE_ACCOUNT_FILE = "credentials.json"
GOOGLE_FOLDER_ID = os.getenv("GOOGLE_FOLDER_ID")

SCOPES = [
    "https://www.googleapis.com/auth/documents.readonly",
    "https://www.googleapis.com/auth/drive.readonly",
]

# ---------------- GOOGLE AUTH ----------------
creds = service_account.Credentials.from_service_account_file(
    SERVICE_ACCOUNT_FILE, scopes=SCOPES
)

docs_service = build("docs", "v1", credentials=creds)
drive_service = build("drive", "v3", credentials=creds)


# ---------------- HELPERS ----------------
def get_google_docs_text(doc_id: str) -> str:
    doc = docs_service.documents().get(documentId=doc_id).execute()
    text = ""
    for content in doc.get("body", {}).get("content", []):
        if "paragraph" in content:
            for element in content["paragraph"]["elements"]:
                if "textRun" in element:
                    text += element["textRun"]["content"]
    return text


def list_google_docs(folder_id):
    query = f"'{folder_id}' in parents and mimeType='application/vnd.google-apps.document'"
    results = drive_service.files().list(q=query, fields="files(id, name)").execute()
    return results.get("files", [])


# ---------------- GLOBAL STATE ----------------
rag_chain = None
is_loading = False

# ---------------- INITIALIZATION ----------------
def initialize_rag():
    global rag_chain, is_loading
    is_loading = True
    try:
        print(f"Fetching Google Docs from folder: {GOOGLE_FOLDER_ID}")
        files = list_google_docs(GOOGLE_FOLDER_ID)
        print(f"Found {len(files)} files.")

        documents = []
        for i, f in enumerate(files):
            print(f"Loading doc {i+1}/{len(files)}: {f['name']}")
            text = get_google_docs_text(f["id"])
            documents.append(
                Document(
                    page_content=text,
                    metadata={"title": f["name"], "doc_id": f["id"]},
                )
            )

        print(f"Loaded {len(documents)} Google Docs.")

        # ---------------- SPLIT + VECTOR DB ----------------
        splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
        chunks = splitter.split_documents(documents)
        print("Total chunks: ", len(chunks))

        embeddings = OpenAIEmbeddings()

        # Reset old DB
        if os.path.exists(DB_NAME):
            try:
                import shutil
                import time
                # Retry logic for Windows file locking issues
                for attempt in range(3):
                    try:
                        shutil.rmtree(DB_NAME)
                        print(f"Deleted old database at {DB_NAME}")
                        break
                    except PermissionError as pe:
                        if attempt < 2:
                            print(f"Retry {attempt + 1}/3: Database locked, waiting...")
                            time.sleep(1)
                        else:
                            print(f"Warning: Could not delete database after 3 attempts. Continuing with existing DB.")
            except Exception as e:
                print(f"Warning: Could not delete old database directory: {e}")

        store = Chroma.from_documents(
            documents=chunks,
            embedding=embeddings,
            persist_directory=DB_NAME
        )

        retriever = store.as_retriever()
        print("Testing retriever...")
        test_docs = retriever.invoke("hello")
        print("Retriever returned:", len(test_docs))

        # ---------------- RAG PIPELINE (LCEL) ----------------
        llm = ChatOpenAI(model=MODEL, temperature=0)

        def format_docs(docs):
            return "\n\n".join(doc.page_content for doc in docs)

        prompt = PromptTemplate(
            input_variables=["context", "question"],
            template="""
        You are a helpful assistant that ONLY answers questions based on the provided context from the documents.

        IMPORTANT INSTRUCTIONS:
        - If the answer to the question is found in the context below, provide a clear and concise answer.
        - If the answer is NOT in the context, you MUST respond with: "I don't have information about that in my knowledge base. Please ask questions related to the documents I have access to."
        - Do NOT use your general knowledge to answer questions that are not covered in the context.
        - Do NOT make up or infer information that is not explicitly stated in the context.

        Context:
        {context}

        Question:
        {question}

        Answer:
        """
        )

        rag_chain = (
            {"context": retriever | format_docs, "question": RunnablePassthrough()}
            | prompt
            | llm
            | StrOutputParser()
        )
        print("RAG initialization complete!")
        
    except Exception as e:
        print(f"Error during initialization: {e}")
        logger.error(f"Error during initialization: {e}")
    finally:
        is_loading = False


# ---------------- FASTAPI ----------------
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    import threading
    thread = threading.Thread(target=initialize_rag)
    thread.start()

@app.post("/chat")
async def chat_api(payload: dict):
    global rag_chain, is_loading
    logger.info(f"Received request: {payload}")
    
    if is_loading:
        return {"answer": "I am still reading your documents. Please give me a moment to finish initializing."}
    
    if rag_chain is None:
        return {"answer": "System initialization failed. Please check the server logs."}

    question = payload.get("question")
    try:
        answer = await rag_chain.ainvoke(question)
        logger.info("Generated answer successfully")
        return {"answer": answer}
    except Exception as e:
        logger.error(f"Error generating answer: {e}")
        return {"error": str(e)}


if __name__ == "__main__":
    # Disable reload to prevent infinite restart loop
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
