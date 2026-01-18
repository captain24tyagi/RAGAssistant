import requests
import time
import sys

def test_chat():
    url = "http://127.0.0.1:8000/chat"
    payload = {"question": "What is in the docs?"}
    
    print(f"Sending request to {url}...")
    start_time = time.time()
    try:
        response = requests.post(url, json=payload, timeout=10)
        end_time = time.time()
        print(f"Response status: {response.status_code}")
        print(f"Response content: {response.json()}")
        print(f"Time taken: {end_time - start_time:.2f} seconds")
    except requests.exceptions.Timeout:
        print("Request timed out! The API is likely hanging.")
    except Exception as e:
        print(f"An error occurred: {e}")

if __name__ == "__main__":
    test_chat()
