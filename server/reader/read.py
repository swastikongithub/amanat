"""Reads the text of one photo at a time, on this computer. The site starts it: server/src/services/reader.js.

One line in: the photo in base64. One line out: {"text": "..."} or {"error": "ValueError"}.
It uses no internet and no port, saves nothing, and ends when the site ends.

It needs the folder .local/parse with
  model/  nvidia/Nemotron-3.5-Parse from huggingface.co, version c06ae3d0360b0c7ad02dd2c8ca678eb8d379f423
  venv/   Python 3.12 with torch 2.11.0, torchvision 0.26.0, transformers 5.14.1, timm 1.0.22, accelerate 1.12.0,
          einops 0.8.1 and beautifulsoup4 4.13.3
"""
import base64, io, json, os, sys

# Only answers go to the site. Whatever a library prints goes elsewhere.
answers = os.fdopen(os.dup(1), "w")
os.dup2(2, 1)
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")

import torch
from PIL import Image
from transformers import AutoModel, AutoProcessor, GenerationConfig

PROMPT = "</s><s><predict_bbox><predict_classes><output_markdown><predict_text_in_pic>"
folder = sys.argv[1]
device = "cuda" if torch.cuda.is_available() else "cpu"
local = dict(trust_remote_code=True, local_files_only=True)
model = AutoModel.from_pretrained(folder, dtype=torch.bfloat16 if device == "cuda" else torch.float32, **local).to(device).eval()
processor = AutoProcessor.from_pretrained(folder, **local)
settings = GenerationConfig.from_pretrained(folder, **local)
settings.max_new_tokens, settings.do_sample, settings.num_beams, settings.repetition_penalty = 1500, False, 1, 1.1


def read(photo):
    image = Image.open(io.BytesIO(photo)).convert("RGB")
    inputs = processor(images=[image], text=PROMPT, return_tensors="pt", add_special_tokens=False).to(device)
    with torch.inference_mode():
        ids = model.generate(**inputs, generation_config=settings)
    return processor.batch_decode(ids, skip_special_tokens=False)[0].replace(PROMPT, "")


for line in sys.stdin.buffer:
    try:
        answer = {"text": read(base64.b64decode(line))}
    except Exception as error:  # Its message could hold a part of the photo, so only its name is passed on.
        answer = {"error": type(error).__name__}
    print(json.dumps(answer), file=answers, flush=True)
