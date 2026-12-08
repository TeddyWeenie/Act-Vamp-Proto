# Writes the turnaround prompt for one NPC (same wording/layout as eda3d/concept/turnaround.txt) and runs sprite-gen.
# usage: python gen_concepts.py <who> turnaround|heads
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(__file__)); from desc import D
who, kind = sys.argv[1], sys.argv[2]
name, ref, role, outfit, hands, pos = D[who]
root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
cdir = os.path.join(root, who, "concept"); os.makedirs(cdir, exist_ok=True)
EDA = os.path.abspath(os.path.join(root, "..", "eda3d", "concept", "turnaround.png"))
if kind == "turnaround":
    p = f"""IMAGE FORMAT: wide landscape image, 3:2 aspect ratio, 1536x1024 pixels.
Character turnaround model sheet for 3D modeling of "{name}", {role}, the same character as in the first reference image (it is made of paper/felt cutout craft, but redraw {name} as a clean 2D anime illustration, NOT paper craft). Keep the exact design, clothes and colours: {outfit}.
Style: clean 2D anime cel shading, crisp dark outlines, flat colors with one shadow tone, exactly like the second reference sheet (same drawing style, same line weight, same layout).
Proportions: chibi SD, exactly the same proportions as the girl in the second reference sheet (big head, head about 40% of total height, short body and short legs).
Layout: four full-body views of the same character side by side in one row, evenly spaced, same height and same scale, feet on the same ground line: FRONT view, LEFT side view (facing left), BACK view, RIGHT side view (facing right). Orthographic, no perspective, eye-level camera.
Pose: relaxed A-pose, arms angled down and slightly away from the body (hands clearly separated from the body by a gap), legs straight and slightly apart, neutral friendly face.
{hands[0].upper() + hands[1:]}. No glow effects. Plain flat light grey background (#d9d9d9), no shadows on the ground, no text, no labels."""
    refs = [os.path.join(root, "ref", ref), EDA]
    out = os.path.join(cdir, "turnaround.png")
else:
    p = f"""IMAGE FORMAT: wide landscape image, 3:2 aspect ratio, 1536x1024 pixels.
Head-only sheet of "{name}", EXACTLY the same chibi character and drawing style as the reference turnaround sheet: big round chibi head, {outfit.split(';')[0]}, with the clothing at the neck just visible. Thick clean dark outlines, flat colors with one shadow tone. NOT paper craft.
Grid of 8 heads in 2 rows x 4 columns, all the same size, evenly spaced, each cut off cleanly at the neck just below the collar.
All heads are seen from a high camera looking DOWN at about 50 degrees (we see the top of the head clearly, the face slightly foreshortened).
Column 1: three-quarter view turned toward the viewer's LEFT (face visible).
Column 2: three-quarter view turned toward the viewer's RIGHT (face visible).
Column 3: three-quarter BACK view turned toward the viewer's LEFT (back of head, one cheek and ear just visible on the left).
Column 4: three-quarter BACK view turned toward the viewer's RIGHT (back of head, one cheek and ear just visible on the right).
Row 1: calm friendly expression, small closed smile. Row 2: effort shout, mouth wide open, determined eyes (in the back views only the open-mouth edge shows).
{os.environ.get("NPC_HEADS_NOTE", "")}
Plain flat light grey background (#d9d9d9), no text, no grid lines."""
    refs = [os.path.join(cdir, "turnaround.png"), os.path.join(root, "ref", ref), os.path.join(root, "..", "eda3d", "concept", "heads.png")]
    out = os.path.join(cdir, "heads.png")
open(out[:-4] + ".txt", "w", encoding="utf-8").write(p)
exe = os.path.join(os.environ["SPRITE_GEN_ROOT"], ".venv", "Scripts", "sprite-gen.exe")
cmd = [exe, "gen", "--provider", "codex", "--model", "gpt-6-sol", "--prompt-file", out[:-4] + ".txt", "--out", out] + sum([["--ref", r] for r in refs], [])
r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", env=dict(os.environ, PYTHONIOENCODING="utf-8"))
print(who, kind, r.returncode, r.stdout[-300:], r.stderr[-500:])
