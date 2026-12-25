# Riprese della Home
I video in `src/film/` nascono dalle foto del server. `profondita.py` stima la distanza di ogni punto (Depth Anything V2 small, `modello/d.onnx` da huggingface.co/onnx-community/depth-anything-v2-small), `gira.py` muove la telecamera nella scena e accende i lampeggianti, `tutte.py` gira tutte le scene. Le foto vanno in `src/`, i video escono in `out/`, poi si comprimono con ffmpeg (crf 27-29).
Quando arrivano clip vere dal gioco basta sostituire i file in `src/film/` con lo stesso nome.
