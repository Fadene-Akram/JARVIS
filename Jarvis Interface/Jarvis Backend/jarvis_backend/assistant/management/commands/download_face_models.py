import urllib.request

from django.core.management.base import BaseCommand

from assistant.face_auth import MODEL_DIR

FILES = {
    "face_detection_yunet_2023mar.onnx": [
        "https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx",
        "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx",
    ],
    "face_recognition_sface_2021dec.onnx": [
        "https://huggingface.co/opencv/face_recognition_sface/resolve/main/face_recognition_sface_2021dec.onnx",
        "https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx",
    ],
}


class Command(BaseCommand):
    help = "Download the YuNet and SFace ONNX models used for face recognition"

    def handle(self, *args, **options):
        MODEL_DIR.mkdir(parents=True, exist_ok=True)
        for name, urls in FILES.items():
            target = MODEL_DIR / name
            if target.exists() and target.stat().st_size > 100_000:
                self.stdout.write(f"{name}: already present")
                continue
            for url in urls:
                try:
                    req = urllib.request.Request(url, headers={"User-Agent": "jarvis-setup"})
                    with urllib.request.urlopen(req, timeout=120) as resp:
                        data = resp.read()
                    if len(data) < 100_000:  # a Git LFS pointer or an error page, not the model
                        raise ValueError(f"only {len(data)} bytes")
                    target.write_bytes(data)
                    self.stdout.write(self.style.SUCCESS(f"{name}: downloaded ({len(data) // 1024} KB)"))
                    break
                except Exception as e:
                    self.stdout.write(f"{name}: {url} failed ({e})")
            else:
                self.stdout.write(self.style.ERROR(
                    f"Could not download {name}. Download it manually from "
                    f"https://github.com/opencv/opencv_zoo/tree/main/models and put it in {MODEL_DIR}"
                ))