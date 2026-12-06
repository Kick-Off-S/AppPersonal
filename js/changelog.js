// Historial de versiones que ve el usuario (Más → Historial de versiones). La primera entrada es la
// versión actual: su lista es la que aparece en "Novedades" al actualizar.
// Al publicar una versión con novedades: subir APP_VERSION en store.js y agregar su entrada ARRIBA.
// Texto pensado para usuarios (qué cambia para ellos), no detalles técnicos.
import { openSheet } from './util.js';

export const CHANGELOG = [
  {
    v: '4.28',
    date: '2026-12-06',
    title: 'Compartir rutinas y ver cómo se hace cada ejercicio',
    items: [
      '<b>📤 Compartir rutinas:</b> arma rutinas para un alumno o amigo y mándaselas por WhatsApp (Ejercicio → Compartir rutinas). Al abrir el enlace se agregan a su app y registra sus series. Si la cambias y la vuelves a mandar, se actualiza sin perder su historial.',
      '<b>📥 Recibir rutinas:</b> abre el enlace, o pégalo en <b>Ejercicio → Importar rutinas</b>. Puedes usar los días que eligió quien la armó o elegir los tuyos.',
      '<b>▶️ Ver cómo se hace:</b> al registrar un ejercicio, o en su historial desde la biblioteca, toca este botón para ver videos de la técnica en YouTube. Necesita internet.',
    ],
  },
  {
    v: '4.27',
    date: '2026-12-06',
    title: 'Más ejercicios y quitar series',
    items: [
      '<b>📚 Biblioteca más grande:</b> casi 190 ejercicios, con variantes con barra, mancuernas, polea, máquina, peso corporal y kettlebell o banda. Puedes filtrar por músculo y por implemento.',
      '<b>− Quitar serie:</b> si agregaste una serie de más, ahora la puedes quitar. Si ya estaba registrada, te pregunta antes de borrarla.',
    ],
  },
  {
    v: '4.26',
    date: '2026-12-06',
    title: 'Deuda de tarjeta corregida',
    items: [
      '<b>💳 Deuda total corregida:</b> si ajustaste la tarjeta con tu banco, las cuotas de compras anteriores ya no se suman otra vez (la cifra del banco ya las incluye). Solo se suman las compras nuevas, con todas sus cuotas.',
      'En <b>ver detalle</b> esas cuotas aparecen aparte, como "ya incluidas", para que veas que no se cuentan.',
    ],
  },
  {
    v: '4.25',
    date: '2026-12-06',
    title: 'Disponible hoy y detalle de la deuda',
    items: [
      '<b>💵 Disponible hoy:</b> si tu sueldo todavía no llega, el número grande muestra lo que tienes hoy. Abajo te dice cuánto tendrás cuando llegue.',
      '<b>🔎 ¿De dónde sale la deuda?</b> En la tarjeta, toca <b>Deuda total → ver detalle</b> para ver cada compra, cuota futura y pago que la forma. Así puedes corregir lo que no cuadre con tu banco.',
    ],
  },
  {
    v: '4.24',
    date: '2026-12-06',
    title: 'Saldo entre meses, día de sueldo y pagos de tarjeta',
    items: [
      '<b>💰 Saldo del mes anterior:</b> lo que te sobra (o te falta) a fin de mes pasa solo al mes siguiente. Puedes elegir desde qué mes contar y con qué saldo partiste (Gastos → Ingresos del mes → Saldo del mes anterior).',
      '<b>📅 Día de sueldo:</b> elige cuándo te llega (último día hábil, primer día hábil, último día del mes o un día fijo). Considera fines de semana y feriados de Chile, y antes de esa fecha te muestra cuánto tienes de verdad hoy.',
      '<b>💳 Pagos de tarjeta de crédito:</b> ahora se separan <b>lo que tienes que pagar</b> (el estado de cuenta), la <b>deuda total</b> (cupo usado) y el <b>disponible</b>. Registra tus pagos y usa <b>Ajustar con mi banco</b> para que las cifras cuadren con tu banco. Agrega el día de facturación en Editar tarjeta.',
    ],
  },
  {
    v: '4.23',
    date: '2026-11-16',
    title: 'Instalar más fácil',
    items: [
      '<b>📲 Aviso para instalar:</b> si abres la app en el navegador del teléfono, arriba aparece cómo instalarla. En Android, con un botón <b>Instalar</b> directo.',
      'Desde la página de bienvenida, el botón <b>Instalar en mi teléfono</b> abre la app con la guía (en Android instala al tiro).',
      'Si la abriste dentro de WhatsApp o Instagram, te avisa que la abras en Safari o Chrome, porque desde ahí no se puede instalar.',
    ],
  },
  {
    v: '4.22',
    date: '2026-11-15',
    title: 'Importar rutinas y dietas',
    items: [
      '<b>📥 Importa tus rutinas</b> (Ejercicio → Mis rutinas → Importar): desde un Excel, un Word, una nota o lo que te mandó tu entrenador por WhatsApp. Entiende cosas como "Lunes y jueves: Torso" y "Press banca 4x8 70 kg (descanso 2 min)".',
      '<b>🥗 Importa tu dieta</b> (Dieta → Importar plan): desde Excel, Word o una lista ("Desayuno 08:00: 2 huevos…"), con días, horas, calorías y macros. Las tablas de una fila por alimento suman las calorías de cada comida.',
      'Antes de guardar ves cómo quedó y puedes editar el texto. Si el archivo es muy antiguo (.xls o .doc), copia y pega su contenido.',
    ],
  },
  {
    v: '4.21',
    date: '2026-11-10',
    title: 'Notas en tus ejercicios',
    items: [
      '<b>📝 Notas por ejercicio:</b> al registrar, anota cómo te fue ("quedé con RIR 1", "podía sacar 4 reps más") o usa los atajos RIR 0, RIR 1, RIR 2, Subir peso… La próxima vez que hagas ese ejercicio, la app te lo recuerda.',
      'Las notas también aparecen en el historial de cada ejercicio.',
      '<b>Precio:</b> la app es gratis mientras está en desarrollo. Si más adelante hay un plan pagado opcional, se avisará antes. Por eso se actualizaron los términos y te pedimos aceptarlos de nuevo.',
    ],
  },
  {
    v: '4.20',
    date: '2026-11-08',
    title: 'Perfiles y reportar problemas',
    items: [
      '<b>🏋️ Perfiles:</b> al empezar eliges "Solo gimnasio", "Gimnasio y alimentación", "Salud" o "Finanzas", y la app muestra solo eso. Cámbialo cuando quieras en Ajustes → Módulos.',
      '<b>Más funciones:</b> una tarjeta te muestra lo que la app también tiene y lo activas con un toque.',
      '<b>🙋 Reportar un problema</b> (Más o Ajustes): cuéntanos qué falló y llega directo a quien administra la app.',
      '<b>Estadísticas anónimas:</b> la app avisa una vez al día su versión y tipo de teléfono, y los errores técnicos, sin tus datos. Se apaga en Ajustes → Privacidad.',
    ],
  },
  {
    v: '4.19',
    date: '2026-11-08',
    title: 'Efecto vidrio y registro más claro',
    items: [
      '<b>✨ Efecto vidrio (Liquid Glass):</b> barras y tarjetas translúcidas y barra inferior flotante. Si tu teléfono va lento, apágalo en Ajustes → Apariencia.',
      '<b>🗑️ Eliminar un entrenamiento</b> empezado por error: toca la ✕ del cronómetro (o "Eliminar" si ya lo terminaste). Puedes borrar todo o solo el cronómetro.',
      '<b>Registro más claro:</b> los consejos aparecen arriba y cada casilla dice qué es (repeticiones o kg).',
    ],
  },
  {
    v: '4.18',
    date: '2026-11-08',
    title: 'Entrenamiento con cronómetro y racha',
    items: [
      '<b>⏱️ Empezar entrenamiento:</b> parte un cronómetro que ves arriba mientras entrenas (también parte solo al registrar la primera serie). Al final tocas <b>Terminar</b> y ves la duración, los ejercicios, las series, los kilos y tus marcas nuevas.',
      '<b>🔥 Racha de entrenamientos:</b> suma cada día que entrenas; los días de descanso no la cortan, solo saltarte un día que tenía rutina.',
      '<b>Tipos de serie:</b> toca el número de la serie para marcarla como <b>C</b> calentamiento, <b>D</b> dropset o <b>F</b> al fallo. El calentamiento no cuenta para marcas ni volumen.',
      '<b>📚 Biblioteca por músculo:</b> pecho, espalda, hombros, bíceps, tríceps, piernas, glúteos, core y cardio, con buscador. Agrega ejercicios a tu rutina desde ahí.',
    ],
  },
  {
    v: '4.17',
    date: '2026-11-08',
    title: 'Gimnasio completo',
    items: [
      '<b>🏋️ Registro serie a serie:</b> toca <b>Registrar</b> en un ejercicio y anota las repeticiones y los kilos de cada serie con botones − / + o el teclado de la app. Se precarga con lo que hiciste la última vez y el peso pasa solo a las series siguientes.',
      '<b>⏱️ Descanso automático:</b> al marcar una serie parte la cuenta regresiva (1 a 3 min, eliges cuánto). Suena y vibra al terminar.',
      '<b>🏆 Marcas e historial:</b> te avisa cuando superas tu mejor peso; en <b>Mis marcas</b> ves el mejor peso, el 1RM estimado y el gráfico de cada ejercicio.',
      '<b>📋 Rutinas listas:</b> Full body, Torso/Pierna, Push/Pull/Legs y Glúteo, para empezar en un toque y ajustarlas a tu gusto.',
      '<b>Series por músculo</b> de la semana y resumen del entrenamiento del día (series, kilos levantados y minutos).',
    ],
  },
  {
    v: '4.16',
    date: '2026-11-08',
    title: 'Agua y peso más fáciles de anotar',
    items: [
      '<b>💧 Agua a mano:</b> "Otro" ahora trae tamaños rápidos (150 ml a 1 L), botones − / + y un teclado de la app para escribir cualquier cantidad. Antes, en algunos teléfonos no dejaba escribir.',
      '<b>⚖️ Peso:</b> se anota con el mismo teclado, con coma para el decimal (ej: 72,4).',
    ],
  },
  {
    v: '4.15',
    date: '2026-10-30',
    title: 'Mejor en Android',
    items: [
      '<b>Botón Atrás de Android:</b> ahora cierra la ventana o el informe abierto, en vez de salir de la pantalla.',
      '<b>Instalar la app</b> (Ajustes): en Android, un botón para instalarla directo; en iPhone, los pasos desde Safari.',
      'El ícono pequeño de las notificaciones se ve bien en Android.',
      'Textos según tu teléfono: Face ID en iPhone, huella en Android, y cómo cuidar tus datos en cada uno.',
    ],
  },
  {
    v: '4.14',
    date: '2026-10-30',
    title: 'Términos y condiciones',
    items: [
      '<b>📜 Términos y condiciones:</b> para seguir usando la app hay que leerlos y aceptarlos (una sola vez, y de nuevo solo si cambian).',
      'Explican qué es la app, que sus cálculos y recordatorios son una guía y no reemplazan a un profesional, y cómo cuidar tus datos.',
      'Puedes volver a leerlos en Más → Términos y condiciones o en Ajustes → Privacidad, donde también ves cuándo los aceptaste.',
    ],
  },
  {
    v: '4.13',
    date: '2026-10-30',
    title: 'Informes e historial de versiones',
    items: [
      '<b>📄 Informe para tu nutricionista</b> (Progreso → Informe): peso, IMC, calorías, proteínas, carbohidratos, grasas, agua, cumplimiento del plan, ejercicio y tus notas. Eliges qué incluir y el período, y lo compartes o guardas como PDF.',
      '<b>📊 Informe del mes</b> (Gastos → Informe del mes): ingresos, gastos por categoría, gastos fijos, cuotas, tarjetas y préstamos en una página.',
      '<b>🗂️ Historial de versiones</b> (Más → Historial de versiones): todos los cambios de la app, versión por versión.',
    ],
  },
  {
    v: '4.12',
    date: '2026-10-30',
    title: 'Préstamos compartidos',
    items: [
      'En el detalle de un préstamo toca <b>Compartir con…</b> y envíale el enlace a esa persona: al abrirlo, el préstamo se anota en su app al revés ("Te prestó Ana"), con las cuotas ya pagadas y sus recordatorios.',
      'Si lo vuelves a compartir, se actualiza en vez de duplicarse.',
      'En iPhone, si el enlace se abre en Safari, copias el código y lo pegas en la app (Gastos → Préstamos → Pegar…).',
    ],
  },
  {
    v: '4.11',
    date: '2026-10-30',
    title: 'Tarjetas, cuotas explicadas y comercios',
    items: [
      '<b>Tarjetas de crédito o débito:</b> eliges con cuál pagaste cada gasto, gasto fijo o préstamo y ves cuánto llevas y el cupo disponible.',
      '<b>Cuotas explicadas:</b> precio al contado, total a pagar, interés y tasa mensual y anual; cada compra en cuotas muestra su calendario.',
      '<b>Comercios conocidos:</b> escribe "Lider", "Copec" o "Netflix" y la categoría se pone sola. Más categorías de gasto.',
    ],
  },
  {
    v: '4.10',
    date: '2026-10-30',
    title: 'Meta de peso realista y avisos de comidas',
    items: [
      '<b>Meta de peso:</b> IMC, rango saludable para tu estatura, meta sugerida, semanas a ritmo sano y si la fecha que elegiste es realista.',
      '<b>Avisos de comidas</b> a la hora de cada comida de tu plan, si no la has marcado.',
      'Privacidad a mano: resumen en la bienvenida y en Más → Privacidad y tus datos.',
    ],
  },
  {
    v: '4.9',
    date: '2026-10-25',
    title: 'Datos más protegidos',
    items: [
      'La app guarda una segunda copia de tus datos en el teléfono: si al abrirla el teléfono entrega la base vacía, se recuperan solos.',
      'El respaldo en la nube nunca se reemplaza por una app vacía.',
      'Diagnóstico de datos en Ajustes → Respaldo.',
    ],
  },
  {
    v: '4.8',
    date: '2026-10-25',
    title: 'Hábitos con horario',
    items: [
      'Los hábitos pueden tener hora: se ordenan por horario y te avisan a esa hora si no los marcaste.',
      'Si abres la app sin datos, puedes recuperarlos desde la nube o desde un archivo.',
      'Aviso: en iPhone, eliminar el ícono de la app borra sus datos; en Android, borrar los datos de Chrome.',
    ],
  },
  {
    v: '4.7',
    date: '2026-10-25',
    title: 'Aviso de privacidad',
    items: [
      'Aviso de privacidad: qué se guarda, dónde, por cuánto tiempo y cómo borrarlo.',
      'Antes de activar la nube, la app te explica qué se guarda y te pide aceptar.',
      'Los datos en la nube que no se usan se borran solos.',
    ],
  },
  {
    v: '4.6',
    date: '2026-10-25',
    title: 'Notificaciones y respaldo automático',
    items: [
      '<b>Notificaciones</b> aunque la app esté cerrada: medicamentos, hábitos, rutina, agua y pagos.',
      '<b>Respaldo automático</b> cifrado con tu contraseña, con código de recuperación para otro teléfono.',
      'El servidor nunca ve tus datos: los avisos se arman en tu teléfono.',
    ],
  },
  {
    v: '4.5',
    date: '2026-10-25',
    title: 'Evaluación nutricional',
    items: ['Calcula tus calorías y macros según edad, estatura, peso, actividad y objetivo.', 'Genera un plan guía de la semana, editable. Es solo una guía: no reemplaza a un nutricionista.'],
  },
  {
    v: '4.4',
    date: '2026-10-25',
    title: 'Medicamentos',
    items: ['Módulo de medicamentos: horarios, dosis, días y duración.', 'Marcar tomas, stock con aviso de reposición y cumplimiento de 7 días.'],
  },
  {
    v: '4.3',
    date: '2026-10-20',
    title: 'Detalles',
    items: ['Compras: productos iguales se juntan en una fila.', 'Cuotas de préstamos que suman exacto, recetas que no se duplican y mejores plurales.'],
  },
  {
    v: '4.2',
    date: '2026-10-20',
    title: 'Cálculos más exactos',
    items: ['El historial (calorías, % cumplido, rachas) ya no cambia al editar el plan o las rutinas.', 'Revisión de datos al cargar y finanzas que cuadran.'],
  },
  {
    v: '4.1',
    date: '2026-10-20',
    title: 'Guardado más seguro',
    items: ['Guardado más robusto y opción de deshacer al restaurar o borrar.', 'PIN más seguro y respaldos con contraseña más fuertes.'],
  },
  {
    v: '4.0',
    date: '2026-10-20',
    title: 'Código de barras',
    items: ['Escanea el código de barras de un producto para registrarlo.', 'Compartir e importar el plan de dieta como archivo.'],
  },
  {
    v: '3.6',
    date: '2026-10-20',
    title: 'Respaldo cifrado y bloqueo',
    items: ['Respaldo con contraseña.', 'Bloqueo de la app con PIN o Face ID.'],
  },
  {
    v: '3.5',
    date: '2026-10-20',
    title: 'Ahorro conectado con Gastos',
    items: ['Los retiros y aportes de ahorro se reflejan en los gastos del mes.'],
  },
  {
    v: '3.4',
    date: '2026-10-20',
    title: 'Armar preparaciones',
    items: ['Arma un plato o sándwich con varios ingredientes y guárdalo.', 'Más tipos de pan, quesos y cecinas.'],
  },
  {
    v: '3.3',
    date: '2026-10-20',
    title: 'Préstamos y sueldo variable',
    items: ['Sueldo fijo o variable y otros ingresos del mes.', 'Préstamos dados y recibidos con calendario de cuotas.', '70 bebidas nuevas: energéticas, jugos, cafés, cervezas y tragos.'],
  },
  {
    v: '3.2',
    date: '2026-10-18',
    title: 'Colores',
    items: ['10 paletas de colores y modo claro u oscuro.'],
  },
  {
    v: '3.1',
    date: '2026-10-18',
    title: 'Logo nuevo',
    items: ['Ícono nuevo de la app.'],
  },
  {
    v: '3.0',
    date: '2026-10-18',
    title: 'Ejercicio, hábitos y compras',
    items: ['Módulos de Ejercicio (rutinas por día), Hábitos (rachas y calendario) y Lista de compras.'],
  },
  {
    v: '2.4',
    date: '2026-10-18',
    title: 'Cuentas de ahorro',
    items: ['Ahorro por cuentas con intereses, rentabilidad y traspasos.'],
  },
  {
    v: '2.3',
    date: '2026-10-18',
    title: 'Módulos',
    items: ['Elige qué módulos usar; ocultarlos no borra sus datos.'],
  },
  {
    v: '2.2',
    date: '2026-10-18',
    title: 'Tamaños de alimentos',
    items: ['Tamaños S, M, L y XL y más alimentos.'],
  },
  {
    v: '2.1',
    date: '2026-10-18',
    title: 'Cantidades flexibles',
    items: ['Cantidades en unidades, fracciones o gramos; las comidas del plan se arman con alimentos.'],
  },
  {
    v: '2.0',
    date: '2026-10-18',
    title: 'Macros y cuotas',
    items: ['Proteínas, carbohidratos y grasas; racha de dieta; topes por categoría; compras en cuotas; exportar a Excel.'],
  },
  {
    v: '1.0',
    date: '2026-10-18',
    title: 'Primera versión',
    items: ['Dieta, calorías, agua, peso, gastos y ahorro, todo en el teléfono.'],
  },
];

const fmt = (s) => new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(s + 'T12:00'));
const list = (e) => `<ul class="news">${e.items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

export function newsHTML(e) {
  return `<h3>Novedades de la versión ${e.v}</h3>${list(e)}`;
}

// Todas las versiones: la actual abierta y las anteriores plegadas.
export function historySheet(current) {
  openSheet(
    `<h3>Historial de versiones</h3>
    <p class="small muted" style="margin-top:0">Estás usando la versión <b>${current}</b>. La app se actualiza sola: cuando hay una nueva, aparece el aviso "Hay una versión nueva".</p>
    <div class="history">${CHANGELOG.map(
      (e, i) => `<details ${i === 0 ? 'open' : ''}><summary><b>${e.v}</b> · ${e.title}<span class="small muted">${fmt(e.date)}</span></summary>${list(e)}</details>`
    ).join('')}</div>
    <div class="actions"><button class="primary" data-close>Listo</button></div>`
  );
}
