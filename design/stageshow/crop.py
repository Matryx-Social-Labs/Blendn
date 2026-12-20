"""Cut a capture to the screen and cover the frame's antialiased rim with the pixels just inside it."""
import sys
from PIL import Image

path, x, y = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
W, H, R = 1206, 2622, 3
im = Image.open(path).convert('RGB').crop((x, y, x + W, y + H))
im.paste(im.crop((R, 0, R + 1, H)).resize((R, H)), (0, 0))
im.paste(im.crop((W - R - 1, 0, W - R, H)).resize((R, H)), (W - R, 0))
im.paste(im.crop((0, R, W, R + 1)).resize((W, R)), (0, 0))
im.save(path)
