/* LODE · Técnica resumida de cada ejercicio del catálogo (3–4 viñetas muy cortas).
   Se muestran al lado de la animación del ejercicio. Clave = nombre del catálogo (se normaliza al buscar). */
(function () {
  var T = {};
  function a(nombres, vinetas) { nombres.split(';').forEach(function (n) { T[n.trim()] = vinetas; }); }

  /* ---------- Pecho ---------- */
  a('Press de banca;Press de banca con barra;Press plano con barra;Press plano con barra (libre);Press de banca en Smith', [
    'Agarre algo más abierto que los hombros',
    'Escápulas juntas y pies firmes',
    'Baja a la parte baja del pecho',
    'Codos a ~45°, no abiertos del todo']);
  a('Press de banca inclinado;Press inclinado en Smith', [
    'Banco a 30–45°',
    'Agarre algo más abierto que los hombros',
    'Baja a la parte alta del pecho',
    'Escápulas juntas, sin despegar glúteos']);
  a('Press de banca declinado;Press declinado en Smith', [
    'Piernas bien sujetas en el banco',
    'Baja a la parte baja del pecho',
    'Codos a ~45°',
    'Sube sin bloquear de golpe']);
  a('Press de banca con mancuernas', [
    'Escápulas juntas, pies firmes',
    'Baja hasta sentir el estiramiento',
    'Codos a ~45° del cuerpo',
    'Sube juntando un poco las mancuernas']);
  a('Press inclinado con mancuernas', [
    'Banco a 30–45°',
    'Baja a los lados de la parte alta del pecho',
    'Codos a ~45°',
    'Sube sin chocar las mancuernas']);
  a('Press declinado con mancuernas', [
    'Piernas sujetas en el banco',
    'Baja a la parte baja del pecho',
    'Codos a ~45°',
    'Sube controlando, sin rebotar']);
  a('Aperturas con mancuernas;Aperturas inclinadas con mancuernas;Aperturas declinadas con mancuernas', [
    'Codos un poco flexionados y fijos',
    'Abre en arco hasta estirar el pecho',
    'Cierra como abrazando un árbol',
    'No bajes más allá del hombro']);
  a('Pullover con mancuerna', [
    'Sujeta la mancuerna con ambas manos',
    'Codos ligeramente flexionados',
    'Baja por detrás de la cabeza sin forzar',
    'Sube hasta encima del pecho']);
  a('Pec deck;Aperturas en Pec Deck;Aperturas en máquina;Contractora de pecho', [
    'Asiento con manos a la altura del pecho',
    'Espalda pegada al respaldo',
    'Cierra apretando el pecho 1 s',
    'Abre lento hasta estirar']);
  a('Cruce de poleas', [
    'Poleas altas, un paso al frente',
    'Codos un poco flexionados',
    'Junta las manos frente a la cadera',
    'Vuelve lento hasta estirar el pecho']);
  a('Cruce de poleas bajo;Aperturas en polea baja', [
    'Poleas abajo, torso un poco inclinado',
    'Sube en arco hacia la altura del pecho',
    'Codos un poco flexionados',
    'Baja lento, sin perder tensión']);
  a('Press de pecho en máquina;Press inclinado en máquina', [
    'Asiento con agarres a la altura del pecho',
    'Espalda y escápulas pegadas',
    'Empuja sin bloquear los codos',
    'Vuelve lento hasta estirar']);
  a('Flexiones', [
    'Manos algo más abiertas que los hombros',
    'Cuerpo recto de cabeza a talones',
    'Baja hasta casi tocar el suelo',
    'Codos a ~45°']);
  a('Flexiones declinadas', [
    'Pies elevados en un banco',
    'Cuerpo recto, abdomen firme',
    'Baja el pecho cerca del suelo',
    'Codos a ~45°']);
  a('Fondos en paralelas;Fondos', [
    'Torso algo inclinado al frente',
    'Baja hasta codos a ~90°',
    'Hombros abajo, lejos de las orejas',
    'Sube sin bloquear de golpe']);
  a('Fondos en banco', [
    'Manos en el banco, dedos al frente',
    'Espalda cerca del banco',
    'Baja hasta codos a ~90°',
    'Empuja con los tríceps']);
  a('Fondos en máquina', [
    'Espalda pegada al respaldo',
    'Codos pegados al cuerpo',
    'Empuja hasta casi estirar',
    'Sube lento']);
  a('Flexiones diamante', [
    'Manos juntas formando un diamante',
    'Codos pegados al cuerpo',
    'Baja el pecho hacia las manos',
    'Cuerpo recto todo el tiempo']);

  /* ---------- Espalda ---------- */
  a('Dominadas;Dominadas lastradas', [
    'Agarre prono algo más abierto que los hombros',
    'Empieza colgado con hombros activos',
    'Sube hasta pasar la barbilla',
    'Baja controlado, sin balanceo']);
  a('Dominadas supinas', [
    'Palmas hacia ti, al ancho de hombros',
    'Sube llevando el pecho a la barra',
    'Codos hacia abajo y atrás',
    'Baja hasta estirar los brazos']);
  a('Dominadas asistidas', [
    'Rodillas o pies sobre la plataforma',
    'Agarre algo más abierto que los hombros',
    'Sube hasta pasar la barbilla',
    'Baja lento']);
  a('Jalón al pecho;Jalón al pecho en polea;Jalón al pecho abierto en polea', [
    'Agarre un poco más abierto que los hombros',
    'Pecho arriba, torso un poco atrás',
    'Baja la barra justo debajo de la barbilla',
    'Sube lento hasta estirar los brazos']);
  a('Jalón al pecho agarre cerrado;Jalón al pecho cerrado en polea;Jalón al pecho en polea (triángulo cerrado)', [
    'Triángulo o agarre estrecho',
    'Torso un poco hacia atrás',
    'Lleva el agarre a la parte alta del pecho',
    'Codos pegados, sube lento']);
  a('Jalón al pecho agarre supino', [
    'Palmas hacia ti, al ancho de hombros',
    'Pecho arriba',
    'Baja la barra a la parte alta del pecho',
    'Codos hacia abajo, sube lento']);
  a('Jalón al pecho unilateral;Jalón a un brazo;Jalón a una mano;Jalón al pecho a un brazo;Jalón unilateral', [
    'Un brazo, torso estable',
    'Tira con el codo hacia la cadera',
    'Lleva la mano junto al hombro',
    'Sube lento hasta estirar']);
  a('Jalón tras nuca', [
    'Solo con buena movilidad de hombro',
    'Agarre abierto',
    'Baja hasta la nuca, sin forzar el cuello',
    'Sube lento']);
  a('Jalón con brazos rectos;Pullover en polea alta;Pullover en polea alta (barra corta);Pullover en polea (barra corta)', [
    'Brazos casi rectos todo el tiempo',
    'Torso un poco inclinado al frente',
    'Lleva la barra hasta los muslos',
    'Sube lento hasta la altura de la cara']);
  a('Pullover en polea con cuerda', [
    'Brazos casi rectos, codos suaves',
    'Cadera atrás y torso un poco inclinado',
    'Baja la cuerda en arco hasta los muslos',
    'Abre la cuerda abajo y sube lento']);
  a('Remo con barra;Remo con barra de pie', [
    'Torso inclinado ~45°, espalda recta',
    'Agarre al ancho de hombros',
    'Tira la barra hacia el ombligo',
    'Junta las escápulas arriba']);
  a('Remo Pendlay', [
    'Torso paralelo al suelo',
    'La barra parte del suelo en cada rep',
    'Tira explosivo hacia el abdomen',
    'Espalda recta, sin levantar el torso']);
  a('Remo en T', [
    'Pies a los lados de la barra',
    'Torso inclinado, espalda recta',
    'Tira hacia el pecho bajo',
    'Junta escápulas, baja lento']);
  a('Remo en Smith', [
    'Torso inclinado ~45°',
    'Espalda recta, rodillas suaves',
    'Tira hacia el ombligo',
    'Baja hasta estirar los brazos']);
  a('Remo con mancuerna', [
    'Mano y rodilla apoyadas en el banco',
    'Espalda recta y paralela al suelo',
    'Lleva el codo hacia la cadera',
    'Baja hasta estirar el brazo']);
  a('Remo con mancuernas en banco inclinado', [
    'Pecho apoyado en el banco a ~30°',
    'Brazos colgando, palmas enfrentadas',
    'Lleva los codos atrás',
    'Junta las escápulas arriba']);
  a('Remo en polea baja;Remo en polea baja (triángulo);Remo en polea cerrado', [
    'Rodillas suaves, espalda recta',
    'Tira el agarre hacia el ombligo',
    'Codos pegados, pecho arriba',
    'Estira los brazos sin encorvarte']);
  a('Remo en polea baja agarre abierto;Remo sentado en polea baja (barra);Remo en polea abierto', [
    'Barra con agarre abierto',
    'Tira hacia la parte baja del pecho',
    'Codos abiertos, junta escápulas',
    'Vuelve sin redondear la espalda']);
  a('Remo unilateral en polea baja', [
    'Torso estable, sin girar',
    'Tira con el codo hacia atrás',
    'Lleva la mano a la cadera',
    'Estira el brazo controlando']);
  a('Remo en máquina', [
    'Pecho apoyado en el respaldo',
    'Tira con los codos atrás',
    'Junta las escápulas 1 s',
    'Vuelve lento']);
  a('Remo invertido', [
    'Barra a la altura de la cadera',
    'Cuerpo recto de cabeza a talones',
    'Lleva el pecho a la barra',
    'Baja hasta estirar los brazos']);
  a('Peso muerto', [
    'Barra sobre la mitad del pie',
    'Espalda recta, pecho arriba',
    'Empuja el suelo, barra pegada al cuerpo',
    'Termina de pie con glúteos apretados']);
  a('Rack pull', [
    'Barra a la altura de las rodillas',
    'Espalda recta, hombros atrás',
    'Extiende la cadera hasta estar de pie',
    'Baja controlando']);
  a('Encogimientos con barra;Encogimientos con mancuernas;Encogimientos en Smith;Encogimientos en máquina;Encogimientos con mancuernas sentado;Encogimiento de hombros en polea baja (barra);Encogimientos con barra en polea;Encogimientos con polea baja', [
    'Brazos estirados y relajados',
    'Sube los hombros hacia las orejas',
    'Aguanta 1 s arriba',
    'Sin girar los hombros']);
  a('Hiperextensiones;Extensión lumbar en máquina', [
    'Cadera en el borde del apoyo',
    'Baja con la espalda recta',
    'Sube hasta quedar alineado',
    'No te arquees de más']);

  /* ---------- Hombros ---------- */
  a('Press militar;Press militar sentado;Press militar en Smith', [
    'Agarre algo más abierto que los hombros',
    'Abdomen y glúteos firmes',
    'Sube la barra por encima de la cabeza',
    'Baja a la altura de la barbilla']);
  a('Press de hombros con mancuernas;Press militar con mancuernas;Press militar con mancuernas sentado', [
    'Mancuernas a la altura de las orejas',
    'Codos un poco al frente',
    'Sube sin chocar las mancuernas',
    'Espalda pegada, sin arquearte']);
  a('Press Arnold', [
    'Empieza con palmas hacia ti',
    'Gira las muñecas mientras subes',
    'Termina con palmas al frente',
    'Baja deshaciendo el giro']);
  a('Press de hombros en máquina', [
    'Agarres a la altura de los hombros',
    'Espalda pegada al respaldo',
    'Empuja sin bloquear los codos',
    'Baja lento']);
  a('Press tras nuca', [
    'Solo con buena movilidad de hombro',
    'Baja hasta la nuca, sin forzar',
    'Cabeza un poco al frente',
    'Sube sin bloquear']);
  a('Elevaciones laterales con mancuernas;Elevaciones laterales en polea;Elevaciones laterales en máquina', [
    'Codos un poco flexionados',
    'Sube hasta la altura de los hombros',
    'Lidera con los codos, no con las manos',
    'Baja lento, sin balanceo']);
  a('Elevaciones frontales con mancuernas;Elevaciones frontales en polea;Elevaciones frontales con barra', [
    'Brazos casi rectos',
    'Sube al frente hasta los ojos',
    'Torso quieto, sin balanceo',
    'Baja lento']);
  a('Pájaros con mancuernas', [
    'Torso inclinado casi paralelo',
    'Codos un poco flexionados',
    'Abre hacia los lados',
    'Junta escápulas, baja lento']);
  a('Pec deck inverso', [
    'Pecho apoyado en el respaldo',
    'Brazos casi rectos',
    'Abre hacia atrás',
    'Vuelve lento sin soltar tensión']);
  a('Face pull;Face pull con cuerda;Face pulls en polea (cuerda);Face pull en polea alta (cuerda);Face pull en polea;Tirón a la cara;Tirón a la cara en polea;Tirón a la cara con cuerda', [
    'Polea a la altura de la cara',
    'Tira la cuerda hacia la frente',
    'Separa las manos al final',
    'Codos altos, junta escápulas']);
  a('Remo al mentón;Remo al mentón en polea', [
    'Agarre al ancho de hombros',
    'Sube la barra pegada al cuerpo',
    'Codos por encima de las manos',
    'Para a la altura del pecho']);
  a('Elevaciones en Y con mancuernas', [
    'Pecho apoyado en banco inclinado',
    'Pulgares hacia arriba',
    'Sube los brazos formando una Y',
    'Baja lento']);

  /* ---------- Bíceps ---------- */
  a('Curl de bíceps con barra;Curl con barra Z', [
    'Agarre al ancho de hombros',
    'Codos pegados al cuerpo',
    'Sube sin balancear el torso',
    'Baja lento hasta estirar']);
  a('Curl de bíceps con mancuernas', [
    'Codos pegados al cuerpo',
    'Gira la palma hacia arriba al subir',
    'Sube sin balanceo',
    'Baja lento hasta estirar']);
  a('Curl martillo con mancuernas', [
    'Palmas enfrentadas todo el tiempo',
    'Codos pegados al cuerpo',
    'Sube hasta el hombro',
    'Baja lento']);
  a('Curl concentrado', [
    'Sentado, codo apoyado en el muslo',
    'Sube la mancuerna hacia el hombro',
    'Aprieta 1 s arriba',
    'Baja hasta estirar']);
  a('Curl inclinado con mancuernas', [
    'Banco a ~45°, brazos colgando',
    'Codos quietos, apuntando abajo',
    'Sube sin adelantar los codos',
    'Baja hasta estirar del todo']);
  a('Curl predicador con barra;Curl predicador con mancuerna;Curl predicador en máquina;Curl predicador', [
    'Axilas pegadas al apoyo',
    'Sube sin despegar los brazos',
    'Baja casi hasta estirar',
    'Sin rebotar abajo']);
  a('Curl en polea;Curl en polea con cuerda;Curl martillo en polea (cuerda)', [
    'Polea abajo, de pie cerca',
    'Codos pegados al cuerpo',
    'Sube hasta el hombro',
    'Baja lento sin soltar tensión']);
  a('Curl en polea alta', [
    'Brazos en cruz a la altura de hombros',
    'Lleva las manos hacia las orejas',
    'Codos quietos',
    'Estira lento']);
  a('Curl araña', [
    'Pecho apoyado en banco inclinado',
    'Brazos colgando en vertical',
    'Sube sin mover los codos',
    'Baja lento']);
  a('Curl invertido con barra;Curl inverso con polea', [
    'Palmas hacia abajo',
    'Codos pegados al cuerpo',
    'Sube hasta el hombro',
    'Muñecas rectas']);

  /* ---------- Tríceps ---------- */
  a('Extensión de tríceps con cuerda;Extensión de tríceps en polea;Extensión de tríceps con barra en polea;Extensión de tríceps con barra', [
    'Codos pegados al cuerpo',
    'Empuja hacia abajo hasta estirar',
    'Con cuerda, separa las manos al final',
    'Sube lento hasta ~90°']);
  a('Extensión de tríceps tras nuca en polea;Extensión de tríceps por encima de la cabeza con polea;Extensión de tríceps por encima de la cabeza en polea (cuerda);Tríceps encima de la cabeza (cuerda);Tríceps encima de la cabeza (barra)', [
    'De espaldas a la polea',
    'Codos junto a la cabeza',
    'Estira los brazos al frente y arriba',
    'Vuelve lento estirando el tríceps']);
  a('Press francés;Press francés con mancuernas', [
    'Acostado, brazos en vertical',
    'Codos quietos y cerrados',
    'Baja hacia la frente',
    'Estira sin mover los codos']);
  a('Extensión de tríceps tras nuca con mancuerna', [
    'Mancuerna con ambas manos arriba',
    'Codos junto a la cabeza',
    'Baja por detrás de la cabeza',
    'Estira sin abrir los codos']);
  a('Patada de tríceps con mancuerna;Patada de tríceps en polea', [
    'Torso inclinado, codo pegado al cuerpo',
    'Brazo paralelo al suelo',
    'Estira el codo hacia atrás',
    'Vuelve lento']);
  a('Extensión de tríceps en máquina', [
    'Codos alineados con el eje',
    'Espalda pegada',
    'Estira hasta casi bloquear',
    'Vuelve lento']);
  a('Press de banca agarre cerrado;Press cerrado en Smith', [
    'Agarre al ancho de hombros',
    'Codos pegados al cuerpo',
    'Baja a la parte baja del pecho',
    'Empuja con los tríceps']);

  /* ---------- Abdomen ---------- */
  a('Crunch;Crunch con peso', [
    'Rodillas flexionadas, pies al suelo',
    'Sube despegando solo los hombros',
    'Exhala al subir',
    'Sin tirar del cuello']);
  a('Crunch en polea;Abdominal en polea;Crunch en polea alta', [
    'De rodillas, cuerda junto a la cabeza',
    'Enrolla el torso hacia abajo',
    'Cadera quieta',
    'Sube lento']);
  a('Crunch en máquina', [
    'Espalda pegada al respaldo',
    'Enrolla el torso al frente',
    'Exhala al bajar',
    'Vuelve lento']);
  a('Plancha', [
    'Codos bajo los hombros',
    'Cuerpo recto de cabeza a talones',
    'Aprieta abdomen y glúteos',
    'Respira sin hundir la cadera']);
  a('Plancha lateral', [
    'Codo bajo el hombro',
    'Cadera arriba, cuerpo en línea',
    'Abdomen firme',
    'Aguanta sin girar']);
  a('Elevación de piernas colgado', [
    'Cuélgate sin balanceo',
    'Sube las piernas hasta 90° o más',
    'Enrolla un poco la pelvis',
    'Baja lento']);
  a('Elevación de piernas en banco', [
    'Espalda baja pegada al banco',
    'Piernas casi rectas',
    'Sube hasta 90°',
    'Baja sin tocar el banco']);
  a('Rueda abdominal', [
    'De rodillas, brazos rectos',
    'Rueda al frente con abdomen firme',
    'No hundas la cadera',
    'Vuelve tirando del abdomen']);
  a('Russian twist;Russian twist con peso', [
    'Sentado, torso inclinado atrás',
    'Pies elevados o apoyados',
    'Gira el torso de lado a lado',
    'Espalda recta']);
  a('Leñador en polea', [
    'Polea alta, de lado a ella',
    'Brazos casi rectos',
    'Gira el torso en diagonal hacia abajo',
    'Pies firmes, vuelve lento']);
  a('Pallof press', [
    'De lado a la polea, a la altura del pecho',
    'Empuja las manos al frente',
    'No dejes que el torso gire',
    'Vuelve al pecho lento']);
  a('Abdominales bicicleta', [
    'Manos junto a la cabeza',
    'Codo hacia la rodilla contraria',
    'Estira la otra pierna',
    'Alterna lento']);
  a('Dead bug', [
    'Espalda baja pegada al suelo',
    'Brazos arriba, rodillas a 90°',
    'Estira brazo y pierna contrarios',
    'Vuelve y alterna']);
  a('Crunch inverso', [
    'Rodillas a 90°, manos al suelo',
    'Lleva las rodillas al pecho',
    'Despega la cadera del suelo',
    'Baja lento']);
  a('Crunch oblicuo', [
    'Acostado de lado o con rodillas giradas',
    'Sube el hombro hacia la cadera',
    'Exhala al subir',
    'Baja lento']);

  /* ---------- Piernas ---------- */
  a('Sentadilla;Sentadilla en Smith', [
    'Pies al ancho de hombros',
    'Pecho arriba, espalda recta',
    'Baja hasta muslos paralelos o más',
    'Rodillas en línea con los pies']);
  a('Sentadilla frontal', [
    'Barra sobre los hombros, codos altos',
    'Torso lo más vertical posible',
    'Baja hasta muslos paralelos o más',
    'Sube empujando con todo el pie']);
  a('Sentadilla búlgara con mancuernas;Zancada búlgara con mancuernas;Sentadilla búlgara en Smith;Búlgaras con mancuernas', [
    'Pie trasero apoyado en el banco',
    'Pie delantero bien adelantado',
    'Baja hasta casi tocar con la rodilla',
    'Empuja con el talón delantero']);
  a('Sentadilla goblet', [
    'Mancuerna pegada al pecho',
    'Pies algo más abiertos que los hombros',
    'Baja entre las rodillas',
    'Torso erguido']);
  a('Sentadilla hack;Sentadilla pendular', [
    'Espalda pegada al respaldo',
    'Pies a la mitad de la plataforma',
    'Baja hasta 90° o más',
    'Sube sin bloquear las rodillas']);
  a('Sentadilla sissy', [
    'Sujétate de un apoyo',
    'Talones arriba, rodillas al frente',
    'Inclina el torso atrás al bajar',
    'Sube con los cuádriceps']);
  a('Sentadilla con peso corporal', [
    'Pies al ancho de hombros',
    'Brazos al frente para equilibrar',
    'Baja hasta muslos paralelos',
    'Rodillas en línea con los pies']);
  a('Prensa de piernas;Prensa inclinada', [
    'Pies al ancho de hombros en la plataforma',
    'Espalda baja pegada al respaldo',
    'Baja hasta ~90° de rodilla',
    'Empuja sin bloquear las rodillas']);
  a('Extensión de cuádriceps;Extensión de pierna;Extensión de piernas;Extensión de pierna a una pierna', [
    'Rodilla alineada con el eje',
    'Espalda pegada al respaldo',
    'Estira la pierna y aprieta 1 s',
    'Baja lento']);
  a('Zancadas con mancuernas;Zancadas con barra;Zancadas en Smith', [
    'Paso largo al frente',
    'Baja hasta casi tocar con la rodilla',
    'Torso erguido',
    'Empuja con el talón delantero']);
  a('Zancadas caminando', [
    'Pasos largos y controlados',
    'Rodilla trasera cerca del suelo',
    'Torso erguido',
    'Avanza empujando con el talón']);
  a('Step up con mancuernas', [
    'Pie entero sobre el cajón',
    'Sube empujando con esa pierna',
    'No te impulses con la de abajo',
    'Baja lento']);
  a('Peso muerto rumano;Peso muerto rumano con mancuernas;Peso muerto rumano en Smith;Peso muerto rumano con barra', [
    'Rodillas un poco flexionadas',
    'Lleva la cadera hacia atrás',
    'Peso pegado a las piernas',
    'Baja hasta estirar los isquios, espalda recta']);
  a('Peso muerto piernas rígidas', [
    'Piernas casi rectas',
    'Cadera atrás, espalda recta',
    'Baja hasta estirar los isquios',
    'Sube apretando glúteos']);
  a('Buenos días', [
    'Barra sobre los trapecios',
    'Rodillas un poco flexionadas',
    'Inclina el torso llevando la cadera atrás',
    'Espalda recta, sube con glúteos']);
  a('Curl femoral;Curl femoral tumbado;Curl femoral acostado;Curl de pierna;Curl de piernas', [
    'Rodilla alineada con el eje',
    'Cadera pegada al banco',
    'Lleva el talón hacia el glúteo',
    'Baja lento']);
  a('Curl femoral sentado', [
    'Rodilla alineada con el eje',
    'Muslos sujetos por el rodillo',
    'Lleva los talones hacia abajo y atrás',
    'Vuelve lento']);
  a('Curl femoral de pie', [
    'Rodilla alineada con el eje',
    'Torso quieto',
    'Lleva el talón al glúteo',
    'Baja lento']);
  a('Curl nórdico', [
    'Tobillos bien sujetos',
    'Cuerpo recto de rodillas a cabeza',
    'Baja lo más lento posible',
    'Ayúdate con las manos al final']);
  a('Curl femoral con mancuerna', [
    'Boca abajo, mancuerna entre los pies',
    'Lleva los talones al glúteo',
    'Cadera pegada al banco',
    'Baja lento']);
  a('Hip thrust;Hip thrust en Smith;Hip thrust en máquina;Hip thrust con barra', [
    'Espalda alta apoyada en el banco',
    'Pies al ancho de cadera',
    'Sube la cadera hasta quedar en línea',
    'Aprieta glúteos 1 s, barbilla abajo']);
  a('Puente de glúteo', [
    'Acostado, rodillas flexionadas',
    'Empuja con los talones',
    'Sube la cadera hasta quedar en línea',
    'Aprieta glúteos arriba']);
  a('Patada de glúteo en polea;Patada de glúteo en máquina', [
    'Torso estable, abdomen firme',
    'Lleva la pierna atrás con el talón',
    'Sin arquear la espalda',
    'Vuelve lento']);
  a('Abducción de cadera en máquina;Abducción de cadera en polea', [
    'Espalda pegada o torso estable',
    'Abre las piernas hacia fuera',
    'Aguanta 1 s',
    'Vuelve lento']);
  a('Aducción de cadera en máquina;Aducción de cadera en polea', [
    'Espalda pegada o torso estable',
    'Cierra las piernas hacia dentro',
    'Aprieta 1 s',
    'Abre lento']);
  a('Pull through en polea', [
    'De espaldas a la polea baja',
    'Cuerda entre las piernas',
    'Cadera atrás con espalda recta',
    'Extiende apretando glúteos']);
  a('Peso muerto sumo', [
    'Piernas muy abiertas, puntas afuera',
    'Agarre por dentro de las rodillas',
    'Pecho arriba, espalda recta',
    'Empuja el suelo hacia los lados']);
  a('Kettlebell swing', [
    'Cadera atrás, espalda recta',
    'Impulsa con la cadera, no con los brazos',
    'Sube hasta la altura del pecho',
    'Deja caer entre las piernas']);
  a('Sentadilla sumo con mancuerna', [
    'Piernas muy abiertas, puntas afuera',
    'Mancuerna colgando al centro',
    'Baja con el torso erguido',
    'Rodillas hacia fuera']);

  /* ---------- Pantorrillas ---------- */
  a('Elevación de pantorrillas;Elevación de pantorrillas de pie;Elevación de pantorrillas en Smith;Elevación de pantorrillas con mancuernas;Gemelos en máquina;Elevación de gemelos de pie', [
    'Puntas en el borde del escalón',
    'Rodillas casi rectas',
    'Baja hasta estirar el talón',
    'Sube lo más alto posible y aguanta 1 s']);
  a('Elevación de pantorrillas sentado', [
    'Rodillas a 90°, apoyo sobre los muslos',
    'Puntas en el borde',
    'Baja hasta estirar',
    'Sube y aguanta 1 s']);
  a('Elevación de pantorrillas en prensa', [
    'Puntas en el borde de la plataforma',
    'Rodillas casi rectas',
    'Empuja con las puntas',
    'Vuelve lento hasta estirar']);

  /* ---------- Cuerpo completo y antebrazo ---------- */
  a('Burpees', [
    'Baja y apoya las manos',
    'Salta atrás a plancha',
    'Vuelve los pies a las manos',
    'Salta arriba con brazos extendidos']);
  a('Thruster con barra', [
    'Barra sobre los hombros',
    'Sentadilla completa',
    'Al subir, empuja la barra arriba',
    'Un solo movimiento fluido']);
  a('Cargada de potencia', [
    'Barra sobre la mitad del pie',
    'Tira explosivo con piernas y cadera',
    'Recibe la barra sobre los hombros',
    'Codos rápidos al frente']);
  a('Curl de muñeca con barra;Curl de muñeca con mancuerna;Curl de muñeca en polea', [
    'Antebrazos apoyados, palmas arriba',
    'Deja bajar la barra a los dedos',
    'Sube flexionando la muñeca',
    'Movimiento corto y lento']);
  a('Curl de muñeca inverso', [
    'Antebrazos apoyados, palmas abajo',
    'Sube el dorso de la mano',
    'Baja lento',
    'Peso ligero']);
  a('Paseo del granjero', [
    'Mancuernas pesadas a los lados',
    'Hombros atrás, torso erguido',
    'Pasos cortos y firmes',
    'Agarre fuerte']);
  a('Rodillo de muñeca', [
    'Brazos al frente a la altura del hombro',
    'Enrolla la cuerda girando las muñecas',
    'Desenrolla lento',
    'Hombros quietos']);
  a('Colgarse de la barra', [
    'Agarre al ancho de hombros',
    'Brazos estirados',
    'Hombros activos, sin hundirte',
    'Respira y aguanta']);

  window.LODE_TECNICA = T;
})();
