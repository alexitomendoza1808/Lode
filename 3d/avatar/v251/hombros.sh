cd __S__
for a in prueba:h mujer:m; do ./ver.sh hb_${a#*:} avatar_${a%:*} ${2:-sentadilla} ${3:-0.5} Spine2 "16,3,1.1,0,0.05,0;60,8,1.1,0,0.05,0;194,3,1.1,0,0.05,0;0,-25,1.1,0,0.05,0" 480 480 & done; wait
python3 -c "
from PIL import Image
a,b=Image.open('tmp/v_hb_h.png'),Image.open('tmp/v_hb_m.png'); o=Image.new('RGB',(a.width,960)); o.paste(a,(0,0)); o.paste(b,(0,480)); o.save('tmp/$1.png')"
