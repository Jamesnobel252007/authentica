import argparse, json
from pathlib import Path
from .pipeline import VerificationPipeline
def main():
    p = argparse.ArgumentParser(); p.add_argument("document"); p.add_argument("--template"); p.add_argument("--output", default="verification-result.json"); a = p.parse_args()
    result = VerificationPipeline().analyze(a.document, a.template)
    Path(a.output).write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))
if __name__ == "__main__": main()
