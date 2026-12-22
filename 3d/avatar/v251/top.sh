cd __S__
./ver.sh $1a avatar_mujer sentadilla 0.5 Spine2 "16,3,0.9,0,0,0;60,5,0.9,0,0,0;194,3,0.9,0,0,0;120,3,0.9,0,0,0" 480 480 &
./ver.sh $1b avatar_mujer sentadilla 0.5 Hips "16,3,1.1,0,0.05,0;80,5,1.1,0,0.05,0;180,3,1.1,0,0.05,0;-60,3,1.1,0,0.05,0" 480 480 & wait
python3 -c "
from PIL import Image
a,b=Image.open('tmp/v_$1a.png'),Image.open('tmp/v_$1b.png'); o=Image.new('RGB',(a.width,960)); o.paste(a,(0,0)); o.paste(b,(0,480)); o.save('tmp/$1.png')"
