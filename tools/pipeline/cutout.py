"""Recorta o Diogo da foto do estúdio, localmente (nenhuma foto sai da máquina).

Uso: python -I tools/pipeline/cutout.py assets-src/fotos/diogo-piano-estudio-escuro.jpg assets-src/cache/diogo-estudio-recorte.png
Requer: pip install "rembg[cpu]" (baixa o modelo BiRefNet-portrait na primeira execução, ~900 MB).
As opções de sessão abaixo reduzem o pico de memória; sem elas o BiRefNet falha em máquinas com ~8 GB livres.
"""
import sys
import onnxruntime as ort
from rembg import remove, new_session
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
opts = ort.SessionOptions()
opts.enable_cpu_mem_arena = False
opts.enable_mem_pattern = False
opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
session = new_session("birefnet-portrait", sess_opts=opts)
remove(Image.open(src).convert("RGB"), session=session).save(out)
print("recorte salvo em", out)
