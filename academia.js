/* LODE · Banco de preguntas del juego entre descansos ("Juega y aprende entre descansos").
   m(nivel, pregunta, [correcta, incorrecta, incorrecta], explicación)  → opción múltiple (se barajan al mostrar)
   v(nivel, afirmación, verdadera?, explicación)                        → verdadero o falso
   x(nivel, frase, ¿es realidad?, explicación)                          → ¿mito o realidad?
   Niveles: 1 Técnica · 2 Nutrición y suplementos · 3 Recuperación · 4 Programación · 5 Anatomía · 6 Mitos del gym */
(function () {
  var P = [], id = 0;
  function m(n, q, o, e) { P.push({ id: 'p' + (++id), n: n, t: 'mc', q: q, o: o, c: 0, e: e }); }
  function v(n, q, ok, e) { P.push({ id: 'p' + (++id), n: n, t: 'vf', q: q, o: ['Verdadero', 'Falso'], c: ok ? 0 : 1, e: e }); }
  function x(n, q, real, e) { P.push({ id: 'p' + (++id), n: n, t: 'mito', q: q, o: ['Realidad', 'Mito'], c: real ? 0 : 1, e: e }); }

  /* ---------- 1 · Técnica ---------- */
  v(1, 'En el peso muerto hay que redondear la espalda para levantar más.', false, 'Falso. La espalda va recta; los lumbares trabajan aguantando esa posición. Redondearla es comprar boletos para la lesión.');
  m(1, '¿Hasta dónde baja la barra en el jalón al pecho?', ['Justo debajo de la barbilla', 'Hasta el ombligo', 'Detrás de la nuca, siempre'], 'Debajo de la barbilla, con el pecho arriba. Más abajo y empiezas a remar en vez de jalar.');
  m(1, 'En la sentadilla, las rodillas deben ir…', ['En línea con las puntas de los pies', 'Hacia dentro, juntitas', 'Bloqueadas todo el rato'], 'En línea con los pies. Rodillas hacia dentro = rodillas tristes.');
  v(1, 'En el press de banca conviene juntar las escápulas.', true, 'Verdadero. Escápulas juntas = hombros protegidos y una base más firme para empujar.');
  m(1, '¿Qué ángulo de codos se recomienda en el press de banca?', ['Unos 45° respecto al cuerpo', '90°, como una T', 'Pegados como en un abrazo'], 'Unos 45°: protege el hombro y deja empujar fuerte. La «T» es la pose favorita del dolor de hombro.');
  v(1, 'Rebotar la barra en el pecho ayuda a crecer más rápido.', false, 'Falso. Solo te quita tensión… y te puede regalar un moretón. Toca suave y empuja.');
  m(1, 'En el curl de bíceps, los codos deben…', ['Quedarse pegados al cuerpo', 'Subir hasta las orejas', 'Moverse como alas de pollo'], 'Pegados. Si se mueven, el hombro se roba el trabajo del bíceps.');
  m(1, '¿Cómo respiras en una repetición pesada?', ['Aire antes de bajar, lo sueltas al subir', 'Aguantas el aire 2 minutos', 'Respiras como perrito todo el rato'], 'Tomas aire y te «aprietas» antes de bajar, y sueltas al pasar lo difícil. Respirar es gratis: úsalo.');
  v(1, 'En el hip thrust conviene mirar al frente con la barbilla hacia el pecho.', true, 'Verdadero. Así la pelvis rota bien y el glúteo hace el trabajo, no tu zona lumbar.');
  m(1, 'En el remo con mancuerna, el codo va hacia…', ['La cadera', 'El techo, lo más lejos posible', 'La oreja contraria'], 'Hacia la cadera: así trabaja el dorsal. Hacia arriba sin control, trabaja tu ego.');
  v(1, 'Bajar el peso lento también cuenta para crecer.', true, 'Verdadero. La fase de bajada (excéntrica) da mucho estímulo. Dejar caer el peso es tirar media repetición.');
  m(1, 'En las elevaciones laterales, ¿hasta dónde subes?', ['Hasta la altura de los hombros', 'Hasta tocar el techo', 'Lo que dé el impulso'], 'Hasta los hombros, liderando con los codos. Más arriba, el trapecio se apunta a la fiesta.');
  v(1, 'En la prensa de piernas es buena idea bloquear las rodillas de golpe arriba.', false, 'Falso. Deja un mínimo de flexión: el peso lo deben aguantar los músculos, no tus articulaciones.');
  m(1, '¿Qué es un buen calentamiento antes de levantar pesado?', ['Series ligeras del mismo ejercicio', 'Ver 3 reels de motivación', 'Ir directo al peso máximo'], 'Series de aproximación con poco peso. Los reels motivan; las series ligeras preparan.');
  v(1, 'En la sentadilla búlgara, el pie trasero empuja la mayor parte del peso.', false, 'Falso. El trasero solo equilibra; la pierna de delante hace casi todo el trabajo.');
  m(1, 'En el peso muerto rumano, el movimiento sale de…', ['Llevar la cadera hacia atrás', 'Doblar mucho las rodillas', 'Encorvar la espalda'], 'Cadera atrás con espalda recta, hasta sentir los isquios estirados.');
  v(1, 'Un rango de movimiento completo suele dar mejores resultados que medias repeticiones.', true, 'Verdadero. Más recorrido controlado = más estímulo. Las «medias» se quedan a medias.');
  m(1, 'En el press militar, ¿qué haces con el abdomen y glúteos?', ['Los aprietas para no arquearte', 'Los relajas para ir cómodo', 'Nada, son decorativos'], 'Apretados: tu torso es la base. Una base floja = espalda arqueada.');

  /* ---------- 2 · Nutrición y suplementos ---------- */
  m(2, '¿Qué nutriente aporta los «ladrillos» para reparar el músculo?', ['La proteína', 'El azúcar', 'La bebida energética'], 'La proteína: sus aminoácidos reconstruyen la fibra muscular. La bebida energética solo reconstruye tu ansiedad.');
  m(2, '¿Para qué sirve principalmente la creatina?', ['Más fuerza y rendimiento en esfuerzos cortos', 'Quemar grasa mientras duermes', 'Que te crezca el pelo'], 'Ayuda a recargar energía rápida (ATP): más reps y más fuerza. Es de los suplementos más estudiados.');
  v(2, 'La creatina hay que «cargarla» sí o sí con dosis gigantes.', false, 'Falso. Con unos 3–5 g al día llegas igual; la carga solo acelera el proceso.');
  m(2, 'Cantidad de proteína al día que suele recomendarse para ganar músculo:', ['Unos 1.6–2.2 g por kg de peso', '10 g en total y ya', 'Todo lo que quepa en el estómago'], 'Alrededor de 1.6–2.2 g por kg. Más no siempre es mejor: tu cuerpo no hace horas extra.');
  v(2, 'La proteína en polvo es «obligatoria» para ganar músculo.', false, 'Falso. Es comida práctica, no magia. Si llegas a tu proteína con comida normal, vas perfecto.');
  m(2, '¿Qué aportan los carbohidratos al entreno?', ['Energía para rendir', 'Nada, son el enemigo', 'Solo grasa abdominal'], 'Son el combustible favorito para entrenar fuerte. Demonizarlos es demonizar tu rendimiento.');
  x(2, 'Comer de noche engorda más que comer de día.', false, 'Mito. Lo que cuenta es el total del día, no la hora. Tu cuerpo no tiene reloj de «calorías prohibidas».');
  m(2, 'Para ganar masa muscular, normalmente necesitas…', ['Un ligero superávit de calorías', 'Comer lo mínimo posible', 'Ayunar 3 días por semana'], 'Un pequeño extra de calorías da material para construir. Construir sin ladrillos es complicado.');
  v(2, 'La cafeína puede mejorar el rendimiento en el entreno.', true, 'Verdadero. Mejora la fuerza y retrasa el cansancio. Eso sí: de noche, mejor no, que el sueño también construye músculo.');
  m(2, '¿Qué alimento tiene más proteína por cada 100 g?', ['Pechuga de pollo', 'Pepino', 'Lechuga'], 'El pollo ronda los 30 g de proteína por 100 g. El pepino es agua con buena actitud.');
  x(2, 'Hay que tomar el batido de proteína en los 30 minutos después de entrenar o se pierde todo.', false, 'Mito. La famosa «ventana anabólica» es mucho más amplia: lo importante es la proteína total del día.');
  v(2, 'Beber suficiente agua influye en tu rendimiento.', true, 'Verdadero. Con poca deshidratación ya bajan la fuerza y la concentración. Bebe aunque no sea «para la foto».');
  m(2, 'Para perder grasa manteniendo músculo es clave…', ['Proteína alta y seguir entrenando fuerza', 'Dejar las pesas y solo hacer cardio', 'Comer solo fruta'], 'Proteína alta + pesas le dicen al cuerpo: «este músculo se queda».');
  x(2, 'Los suplementos «quemagrasa» hacen el trabajo por ti.', false, 'Mito. Como mucho ayudan un poquito; el déficit de calorías sigue siendo el que manda.');
  v(2, 'Las grasas saludables (aguacate, nueces, aceite de oliva) son necesarias en tu dieta.', true, 'Verdadero. Participan en las hormonas y la salud general. Grasa en la comida ≠ grasa en el abdomen.');
  m(2, '¿Cuál es la fuente de energía principal en series intensas y cortas?', ['El glucógeno (carbohidratos)', 'La grasa del abdomen', 'La fuerza de voluntad'], 'El glucógeno, que viene de los carbohidratos. La fuerza de voluntad ayuda, pero no da calorías.');
  x(2, 'La creatina daña los riñones de personas sanas.', false, 'Mito. En personas sanas y a dosis normales, los estudios no muestran daño. Si tienes un problema renal, consulta a tu médico.');
  m(2, 'El huevo es una fuente de…', ['Proteína de alta calidad', 'Solo colesterol malo', 'Nada útil'], 'Proteína completa y barata. El huevo no tiene la culpa de nada.');

  /* ---------- 3 · Recuperación ---------- */
  m(3, '¿Cuándo crece realmente el músculo?', ['Mientras descansas y te recuperas', 'Solo mientras entrenas', 'Mientras te miras al espejo'], 'Entrenar da el estímulo; el músculo se construye después, descansando y comiendo. El espejo solo lo confirma.');
  m(3, '¿Cuántas horas de sueño ayudan a ganar músculo?', ['Unas 7–9 horas', '3 horas, como los campeones', 'Dormir es para débiles'], 'Entre 7 y 9 horas. Dormir poco sube el cansancio y baja la fuerza. Dormir es entrenar con los ojos cerrados.');
  v(3, 'Tener agujetas es la prueba de que entrenaste bien.', false, 'Falso. Las agujetas indican algo nuevo o intenso, no un mejor entreno. Puedes crecer sin ellas.');
  m(3, '¿Cuánto descanso entre series pesadas de ejercicios grandes?', ['Unos 2–3 minutos', '5 segundos', 'Hasta que acabe la serie de Netflix'], 'En los ejercicios básicos y pesados, 2–3 minutos ayudan a rendir mejor en la siguiente serie.');
  v(3, 'Entrenar el mismo músculo muy fuerte todos los días acelera los resultados.', false, 'Falso. Sin recuperación no hay progreso. Un músculo necesita sus 48–72 h tras un entreno duro.');
  m(3, 'Un «deload» (semana de descarga) sirve para…', ['Bajar la carga y recuperarte para seguir progresando', 'Dejar el gym para siempre', 'Entrenar el doble'], 'Una semana suave cada cierto tiempo deja que el cuerpo se recupere y vuelvas más fuerte.');
  v(3, 'El estiramiento estático antes de levantar pesado siempre previene lesiones.', false, 'Falso. Antes de levantar funciona mejor un calentamiento dinámico y series ligeras. Los estiramientos largos, mejor después.');
  m(3, '¿Qué señal indica que quizá necesitas más descanso?', ['Fuerza estancada y cansancio constante', 'Ganas de entrenar', 'Que te queda bien la camiseta'], 'Si la fuerza baja y estás siempre cansado, tu cuerpo pide pausa. Escúchalo antes de que grite.');
  x(3, 'El estrés y el mal sueño pueden frenar tus ganancias.', true, 'Realidad. Afectan a hormonas y recuperación. A veces el mejor suplemento es una siesta.');
  v(3, 'Caminar o moverte suave en días de descanso puede ayudar a recuperarte.', true, 'Verdadero. El descanso activo mueve la sangre y reduce la rigidez. Sofá sí, pero con paseo.');
  m(3, '¿Qué hacer si sientes dolor agudo en una articulación al entrenar?', ['Parar ese ejercicio y revisarlo', 'Subir el peso para «calentarla»', 'Ignorarlo, es debilidad'], 'Dolor agudo = señal de alto. Las agujetas se aguantan; el dolor articular no.');
  x(3, 'Las duchas frías justo después de entrenar fuerza siempre mejoran la hipertrofia.', false, 'Mito. El frío intenso justo después puede incluso frenar un poco la ganancia de músculo. Para recuperar sensación, bien; para crecer, no es magia.');
  m(3, '¿Qué ayuda más a recuperarse entre entrenos?', ['Dormir bien y comer suficiente', 'Una pistola de masaje carísima', 'Mirar fotos de pesas'], 'Lo básico gana: sueño y comida. Los gadgets son el extra, no el plato fuerte.');
  v(3, 'Entrenar con una lesión «para no perder el ritmo» es buena idea.', false, 'Falso. Mejor adaptar o descansar esa zona. Perder una semana es mejor que perder tres meses.');
  m(3, 'La hidratación durante el entreno…', ['Ayuda a mantener el rendimiento', 'Te hace más débil', 'Solo importa en verano'], 'Unos sorbos entre series mantienen tu motor funcionando. El cuerpo no sabe qué estación es.');
  x(3, 'Si no sudas mucho, no entrenaste bien.', false, 'Mito. El sudor depende del calor y de tu cuerpo, no de la calidad del entreno.');

  /* ---------- 4 · Programación ---------- */
  m(4, '¿Qué es la sobrecarga progresiva?', ['Aumentar poco a poco la exigencia (peso, reps…)', 'Cargar la mochila de proteínas', 'Entrenar hasta desmayarte'], 'Es la clave del progreso: cada cierto tiempo, un poco más. Tu cuerpo solo cambia si le das motivo.');
  m(4, '¿Qué significa RIR 2?', ['Terminar la serie con 2 repeticiones en reserva', 'Repetir el ejercicio 2 veces', 'Reír 2 veces por serie'], 'RIR = repeticiones en reserva. RIR 2: podrías hacer 2 más. Aunque reír entre series tampoco está mal.');
  m(4, 'Para ganar músculo, ¿cuántas series por músculo a la semana se suelen recomendar?', ['Unas 10–20', '1 y ya', '100, sin excepción'], 'Entre 10 y 20 series semanales por músculo funciona para la mayoría. Más no siempre suma.');
  v(4, 'Para ganar músculo sirven rangos de repeticiones variados si llegas cerca del fallo.', true, 'Verdadero. De 5 a 30 reps puedes crecer si la serie es exigente. El «solo 8–12» es una guía, no una ley.');
  m(4, '¿Cuántas veces por semana conviene entrenar cada músculo?', ['Unas 2 veces', 'Una vez al mes', '7 días, sin piedad'], 'Dos veces por semana suele dar mejores resultados que una. Siete veces suele dar lesiones.');
  v(4, 'Para ganar fuerza conviene usar repeticiones bajas con mucho peso.', true, 'Verdadero. Entre 1 y 6 reps con peso alto entrena la fuerza máxima. Para músculo, el rango es más amplio.');
  m(4, '¿Qué es una superserie?', ['Dos ejercicios seguidos sin descanso entre ellos', 'Una serie con capa y antifaz', 'Una serie de 100 reps'], 'Dos ejercicios uno tras otro, y luego descansas. Ahorra tiempo; la capa es opcional.');
  m(4, '¿Qué es un «drop set»?', ['Bajar el peso al fallar y seguir sin descanso', 'Tirar la mancuerna al suelo', 'Saltarte el entreno'], 'Al llegar al fallo, bajas el peso y sigues. Intenso: úsalo con moderación (y sin tirar nada).');
  v(4, 'Cambiar de rutina cada semana es necesario para «confundir al músculo».', false, 'Falso. El músculo no se confunde: progresa con constancia. Cambia cuando te estanques, no por aburrimiento.');
  m(4, 'Si haces 10 reps fáciles con un peso, lo ideal es…', ['Subir un poco el peso la próxima vez', 'Bajarlo para ir más cómodo', 'Nunca tocarlo'], '¡Toca subir! Esa es la sobrecarga progresiva en acción. LODE te recuerda tu último peso para eso.');
  v(4, 'Apuntar tus pesos y repeticiones te ayuda a progresar más.', true, 'Verdadero. Lo que se mide, mejora. Por eso estás usando LODE 😎');
  m(4, '¿Qué ejercicios suelen ir al principio del entreno?', ['Los multiarticulares pesados (sentadilla, press…)', 'Los de antebrazo', 'Los abdominales'], 'Los grandes y pesados primero, cuando estás fresco. El antebrazo puede esperar.');
  v(4, 'Llegar al fallo en todas las series de todos los ejercicios es lo mejor.', false, 'Falso. Cansa mucho y cuesta recuperarse. Quedarte a 1–2 reps del fallo da casi el mismo estímulo.');
  m(4, 'Una serie de calentamiento…', ['No cuenta como serie efectiva', 'Vale doble', 'Es la más importante'], 'Prepara el cuerpo, pero no suma como serie efectiva. En LODE puedes marcarla con la «C».');
  m(4, '¿Qué es la frecuencia de entrenamiento?', ['Cuántas veces entrenas un músculo por semana', 'Tu canción favorita del gym', 'Tus pulsaciones'], 'Las veces por semana que trabajas un músculo. La canción favorita también ayuda, eso sí.');
  v(4, 'Si te estancas varias semanas, revisar descanso, comida y volumen es buena idea.', true, 'Verdadero. Los estancamientos casi siempre vienen de ahí. Primero revisa lo básico.');

  /* ---------- 5 · Anatomía ---------- */
  m(5, '¿Qué músculo trabaja más el jalón al pecho?', ['El dorsal ancho', 'El cuádriceps', 'El gemelo'], 'El dorsal ancho, el que te da forma de «V». El gemelo solo mira.');
  m(5, '¿Qué músculo extiende el codo?', ['El tríceps', 'El bíceps', 'El pectoral'], 'El tríceps. Ocupa unos dos tercios del brazo: si quieres brazos grandes, no lo olvides.');
  m(5, 'El cuádriceps está…', ['En la parte delantera del muslo', 'En la espalda', 'En el antebrazo'], 'Delante del muslo, con 4 cabezas (de ahí el nombre). Sentadilla y prensa son su casa.');
  m(5, '¿Qué cabeza del deltoides trabajan los pájaros?', ['La posterior', 'La anterior', 'Ninguna, son para las alas'], 'La posterior, la parte de atrás del hombro. Clave para unos hombros redondos y sanos.');
  v(5, 'El glúteo mayor es uno de los músculos más grandes del cuerpo.', true, 'Verdadero. Y uno de los más fuertes: hip thrust y sentadilla lo adoran.');
  m(5, 'Los isquiotibiales se encargan de…', ['Doblar la rodilla y extender la cadera', 'Levantar los brazos', 'Masticar'], 'Doblan la rodilla y extienden la cadera. Curl femoral y peso muerto rumano son sus favoritos.');
  m(5, '¿Qué músculo trabaja más el press de banca?', ['El pectoral mayor', 'El trapecio', 'El sóleo'], 'El pectoral mayor, con ayuda del tríceps y el hombro delantero.');
  v(5, 'Los abdominales se trabajan también en ejercicios como la sentadilla y el peso muerto.', true, 'Verdadero. Trabajan para estabilizar el torso. Aun así, un poco de trabajo directo suma.');
  m(5, '¿Dónde está el trapecio?', ['En la parte alta de la espalda y el cuello', 'En la pantorrilla', 'En la planta del pie'], 'Del cuello a media espalda. Los encogimientos son su ejercicio estrella.');
  m(5, 'El bíceps, además de doblar el codo…', ['Gira la palma hacia arriba', 'Estira la pierna', 'Mueve los dedos del pie'], 'También supina (gira la palma hacia arriba). Por eso girar la mancuerna al subir lo activa más.');
  m(5, '¿Qué músculo trabajan las elevaciones de pantorrilla?', ['Gemelos y sóleo', 'Bíceps', 'Dorsales'], 'Gemelos y sóleo. De rodillas rectas, más gemelo; sentado, más sóleo.');
  v(5, 'Los lumbares (erectores de la columna) trabajan en el peso muerto aunque la espalda no se mueva.', true, 'Verdadero. Trabajan de forma isométrica: aguantan la espalda recta mientras las piernas y la cadera mueven la barra.');
  m(5, 'El músculo que más trabaja en el curl martillo, además del bíceps, es…', ['El braquial y el braquiorradial', 'El glúteo', 'El cuello'], 'El braquial y el braquiorradial (antebrazo). Brazos más gruesos vistos de frente.');
  m(5, 'Los oblicuos ayudan a…', ['Girar e inclinar el torso', 'Respirar por la nariz', 'Correr más rápido sí o sí'], 'Giran e inclinan el torso. Leñador y plancha lateral los ponen a trabajar.');
  v(5, 'El corazón también es un músculo.', true, 'Verdadero. Y el cardio es su entreno de piernas. No te lo saltes.');
  m(5, 'El romboides ayuda a…', ['Juntar las escápulas', 'Cerrar el puño', 'Subir la rodilla'], 'Junta las escápulas. Los remos lo trabajan; tu postura lo agradece.');

  /* ---------- 6 · Mitos del gym ---------- */
  x(6, 'Si dejas de entrenar, el músculo se convierte en grasa.', false, 'Mito. Son tejidos distintos: el músculo puede encogerse y la grasa crecer, pero uno no se transforma en el otro.');
  x(6, 'Hacer abdominales quema la grasa del abdomen.', false, 'Mito. No se puede quemar grasa «en un punto». Se pierde grasa en general con déficit calórico.');
  x(6, 'Las mujeres se ponen «enormes» si levantan pesas.', false, 'Mito. Ganar mucho músculo cuesta años. Lo normal es verse más fuerte y definida.');
  x(6, 'Sudar más significa quemar más grasa.', false, 'Mito. El sudor es agua para enfriarte. Lo que pierdes en la sauna vuelve con el primer vaso de agua.');
  x(6, 'La fuerza mejora en las primeras semanas sobre todo por el sistema nervioso.', true, 'Realidad. Al principio aprendes a usar mejor tus músculos; el crecimiento viene después.');
  x(6, 'Sin dolor no hay ganancia (no pain, no gain).', false, 'Mito. Esfuerzo sí, dolor no. El dolor de articulaciones es una alarma, no una medalla.');
  x(6, 'Puedes ganar músculo y perder grasa a la vez, sobre todo al empezar.', true, 'Realidad. Se llama recomposición corporal y es más fácil en principiantes o al volver de un parón.');
  x(6, 'Las repeticiones altas «tonifican» y las bajas «dan volumen».', false, 'Mito. «Tonificar» es ganar algo de músculo y perder grasa. Ambos rangos sirven para crecer.');
  x(6, 'Las máquinas no sirven para ganar músculo, solo los pesos libres.', false, 'Mito. El músculo no sabe si es una máquina o una barra: solo siente la tensión. Ambas funcionan.');
  x(6, 'Comer 6 veces al día acelera el metabolismo.', false, 'Mito. Lo que cuenta es el total del día. Come las veces que te sienten bien.');
  x(6, 'Entrenar en ayunas quema mucha más grasa al final del día.', false, 'Mito. Puede quemar más grasa durante el entreno, pero al final del día la diferencia es mínima.');
  x(6, 'Las sentadillas profundas son malas para las rodillas.', false, 'Mito. Con buena técnica y carga adecuada, la sentadilla profunda es segura y muy efectiva.');
  x(6, 'Los principiantes progresan más rápido que los avanzados.', true, 'Realidad. Al empezar subes peso casi cada semana: disfruta esas «ganancias de novato».');
  x(6, 'Necesitas suplementos para tener buenos resultados.', false, 'Mito. Entreno, comida, sueño y constancia son el 95 %. Los suplementos son el 5 % de decoración.');
  x(6, 'El músculo pesa más que la grasa.', false, 'Mito con truco: 1 kg es 1 kg. Lo que pasa es que el músculo ocupa menos espacio, por eso te ves más firme.');
  x(6, 'Estirar mucho hace que crezcas de altura.', false, 'Mito. La altura depende sobre todo de la genética y del crecimiento en la adolescencia.');
  x(6, 'Levantar pesas de joven frena el crecimiento.', false, 'Mito. Con buena técnica y supervisión, entrenar fuerza es seguro y beneficioso para los jóvenes.');

  window.LODE_ACADEMIA = {
    preguntas: P,
    niveles: [
      { n: 1, t: 'Técnica', i: '🏋️' }, { n: 2, t: 'Nutrición', i: '🥩' }, { n: 3, t: 'Recuperación', i: '😴' },
      { n: 4, t: 'Programación', i: '📈' }, { n: 5, t: 'Anatomía', i: '🫀' }, { n: 6, t: 'Mitos del gym', i: '🧨' }
    ]
  };
})();
