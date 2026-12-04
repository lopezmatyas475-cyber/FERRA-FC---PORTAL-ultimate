import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';
import { createFerraAuthHelper } from './ferraAuth';
import {
  Shield,
  Users,
  Trophy,
  FolderOpen,
  Folder,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Upload,
  Copy,
  Check,
  Search,
  ExternalLink,
  Send,
  Sparkles,
  Lock,
  Unlock,
  ClipboardCheck,
  Link2,
  BarChart3,
  MessageSquare,
  Bell,
  Shirt,
  MapPin,
  LogOut,
  Plus,
  Calendar,
  DollarSign,
  Eye,
  X,
  Award,
  Bot,
  Trash2,
  Edit3,
  Cloud
} from 'lucide-react';

const STORAGE_KEY = 'ferra_fc_firebase_v1_state';
const OFFICIAL_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1O3NEwjJCGJvL8VzONGYFlqqW7ZIecso168Cd79N1Hiw/edit';

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDvNQv2BoU29vR9B9RpgS5mWD6sbxnKECE",
  authDomain: "portal-ferra-fc.firebaseapp.com",
  projectId: "portal-ferra-fc",
  storageBucket: "portal-ferra-fc.firebasestorage.app",
  messagingSenderId: "1050341808318",
  appId: "1:1050341808318:web:69ea0d88fabd5b26d1e6ef",
  measurementId: "G-0408HMJ32F"
};

let dbInstance = null;
let authHelperInstance = null;
try {
  const fbApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  dbInstance = getFirestore(fbApp);
  authHelperInstance = createFerraAuthHelper(fbApp, dbInstance);
} catch (err) {
  dbInstance = null;
  authHelperInstance = null;
}

const DEFAULT_CATEGORIAS_POR_RAMA = {
  Infantil: ['2013', '2014', '2015', '2016', '2017', '2018', '2019', '2020', '2021'],
  Juvenil: ['2008', '2009', '2010', '2011', '2012', '2013']
};

const MESES_OPCIONES = [
  'Matrícula / Fichaje',
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];

const DEFAULT_THEME = {
  negro: '#09090b',
  azul: '#1e3a8a',
  amarillo: '#facc15'
};

const GOOGLE_APPS_SCRIPT_CODE = `// ============================================================================
// GOOGLE APPS SCRIPT - CONEXIÓN DIRECTA WEB FERRA FC -> DRIVE & GOOGLE SHEETS
// ============================================================================
const NOMBRE_CARPETA_RAIZ = "Comprobantes_Pagos";
const NOMBRE_HOJA_DESTINO = "Registro de Pagos";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const hoja = ss.getSheetByName(NOMBRE_HOJA_DESTINO) || ss.getSheets()[0];

    const rama = (data.rama || "Infantil").trim();
    const categoria = String(data.categoria || "").trim();
    const apellidoNombre = (data.apellidoNombre || "Jugador").trim();
    const fechaPago = (data.fechaPago || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd")).trim();
    const mesAbona = (data.mesAbona || "Mes").trim();
    const monto = Number(data.monto) || 0;
    const formato = (data.formato || "PDF").trim();

    const anio = fechaPago.substring(0, 4) || new Date().getFullYear().toString();
    const carpetaRaiz = obtenerOCrearCarpeta(DriveApp.getRootFolder(), NOMBRE_CARPETA_RAIZ);
    const carpetaAnio = obtenerOCrearCarpeta(carpetaRaiz, anio);
    const nombreRama = rama.toLowerCase().includes("juvenil") ? "Juveniles" : "Infantiles";
    const carpetaRama = obtenerOCrearCarpeta(carpetaAnio, nombreRama);
    const carpetaCategoria = obtenerOCrearCarpeta(carpetaRama, "Categoria_" + categoria);

    let urlArchivoDrive = "Sin archivo adjunto";
    const nombreFinal = data.archivoNombreRenombrado || (fechaPago + "_" + limpiarTexto(apellidoNombre) + "_" + limpiarTexto(mesAbona) + ".pdf");

    if (data.fileBase64 && data.mimeType) {
      const bytes = Utilities.base64Decode(data.fileBase64);
      const blob = Utilities.newBlob(bytes, data.mimeType, nombreFinal);
      const archivoGuardado = carpetaCategoria.createFile(blob);
      urlArchivoDrive = archivoGuardado.getUrl();
    }

    hoja.appendRow([
      new Date(),
      rama,
      categoria,
      apellidoNombre,
      fechaPago,
      mesAbona,
      monto,
      formato,
      urlArchivoDrive,
      "Pendiente"
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, url: urlArchivoDrive, nombreArchivo: nombreFinal }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function obtenerOCrearCarpeta(padre, nombre) {
  const iter = padre.getFoldersByName(nombre);
  return iter.hasNext() ? iter.next() : padre.createFolder(nombre);
}

function limpiarTexto(txt) {
  return String(txt)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "_");
}`;

const formatARS = (num) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0
  }).format(Number(num) || 0);

const sanitizarSegmento = (str) =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '_');

function obtenerInfoMesActual() {
  const ahora = new Date();
  const meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  const mesNombre = meses[ahora.getMonth()];
  const anio = ahora.getFullYear();
  return {
    mesNombre,
    anio,
    leyendaImpaga: `CUOTA IMPAGA DESDE EL 1° DE ${mesNombre.toUpperCase()} ${anio} — PENDIENTE DE PAGO`
  };
}

function calcularCuotaEstablecidaJugador(jugador, jugadoresFamilia, beneficioSecreto, cuotasBase) {
  const base = (cuotasBase && cuotasBase[jugador.rama]) || (jugador.rama === 'Juvenil' ? 30000 : 25000);
  const idx = (jugadoresFamilia || []).findIndex((j) => j.id === jugador.id);
  if (idx === -1) return base;
  if (beneficioSecreto === '2x1') return idx % 2 === 1 ? 0 : base;
  if (beneficioSecreto === '3x2') return idx % 3 === 2 ? 0 : base;
  if (beneficioSecreto === 'beca_parcial') return Math.round(base * 0.5);
  if (beneficioSecreto === 'beca_total') return 0;
  return base;
}

function calcularTotalCuotaEstablecidaFamilia(familia, cuotasBase) {
  if (!familia) return 0;
  const jugadores = familia.jugadores || [];
  return jugadores.reduce((acc, j) => {
    if (j.cuotaAlDia) return acc;
    return acc + calcularCuotaEstablecidaJugador(j, jugadores, familia.beneficioSecreto, cuotasBase);
  }, 0);
}

const INITIAL_CLOUD_STATE = {
  families: [],
  comprobantes: [],
  sesionesIA: [],
  torneos: [],
  comunicados: [],
  categoriasPorRama: DEFAULT_CATEGORIAS_POR_RAMA,
  cuotasBase: { Infantil: 25000, Juvenil: 30000 },
  clubConfig: {
    alias: '',
    cbu: '',
    titular: 'Escuela de Fútbol Ferra FC',
    sheetUrl: OFFICIAL_SHEET_URL,
    webhookUrl: '',
    escudoDataUrl: '',
    theme: DEFAULT_THEME
  }
};

export default function App() {
  const infoMes = useMemo(() => obtenerInfoMesActual(), []);
  const skipNextCloudPush = useRef(false);
  const [cloudStatus, setCloudStatus] = useState('conectando');
  const [usuarioAuth, setUsuarioAuth] = useState(null);
  const [rolFirestore, setRolFirestore] = useState('familia');

  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...INITIAL_CLOUD_STATE,
          ...parsed,
          categoriasPorRama: parsed.categoriasPorRama || DEFAULT_CATEGORIAS_POR_RAMA,
          cuotasBase: parsed.cuotasBase || { Infantil: 25000, Juvenil: 30000 },
          clubConfig: {
            ...INITIAL_CLOUD_STATE.clubConfig,
            ...(parsed.clubConfig || {}),
            sheetUrl: parsed.clubConfig?.sheetUrl || OFFICIAL_SHEET_URL,
            theme: { ...DEFAULT_THEME, ...(parsed.clubConfig?.theme || {}) }
          }
        };
      }
    } catch (e) {
      // Fallback limpio
    }
    return INITIAL_CLOUD_STATE;
  });

  useEffect(() => {
    if (!authHelperInstance) return;
    const unsubscribe = authHelperInstance.observarSesion((user, rol) => {
      setUsuarioAuth(user);
      if (rol) {
        setRolFirestore(rol);
      } else {
        setRolFirestore('familia');
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincronización en tiempo real con Firestore (todos los navegadores y dispositivos)
  useEffect(() => {
    if (!dbInstance) {
      setCloudStatus('local');
      return;
    }
    const docRef = doc(dbInstance, 'ferra_fc_portal', 'estado_global');
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const remote = snap.data();
          skipNextCloudPush.current = true;
          setState((prev) => ({
            ...prev,
            families: Array.isArray(remote.families) ? remote.families : [],
            comprobantes: Array.isArray(remote.comprobantes) ? remote.comprobantes : [],
            sesionesIA: Array.isArray(remote.sesionesIA) ? remote.sesionesIA : [],
            torneos: Array.isArray(remote.torneos) ? remote.torneos : [],
            comunicados: Array.isArray(remote.comunicados) ? remote.comunicados : [],
            categoriasPorRama: remote.categoriasPorRama || DEFAULT_CATEGORIAS_POR_RAMA,
            cuotasBase: remote.cuotasBase || { Infantil: 25000, Juvenil: 30000 },
            clubConfig: {
              ...prev.clubConfig,
              ...(remote.clubConfig || {}),
              sheetUrl: remote.clubConfig?.sheetUrl || OFFICIAL_SHEET_URL,
              theme: { ...DEFAULT_THEME, ...(remote.clubConfig?.theme || {}) }
            }
          }));
        }
        setCloudStatus('sincronizado');
      },
      () => {
        setCloudStatus('local');
      }
    );
    return () => unsub();
  }, []);

  // Guardar en localStorage y empujar cambios a Firestore
  useEffect(() => {
    const safeComprobantes = (state.comprobantes || []).map((c) => ({
      ...c,
      previewDataUrl: c.previewDataUrl && c.previewDataUrl.length < 90000 ? c.previewDataUrl : ''
    }));
    const payload = {
      ...state,
      comprobantes: safeComprobantes
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      // Ignorar cuota local llena
    }

    if (!dbInstance || !usuarioAuth) return;
    if (skipNextCloudPush.current) {
      skipNextCloudPush.current = false;
      return;
    }
    const docRef = doc(dbInstance, 'ferra_fc_portal', 'estado_global');
    setDoc(docRef, payload, { merge: true }).catch(() => {
      setCloudStatus('local');
    });
  }, [state, usuarioAuth]);

  const themeColors = state.clubConfig?.theme || DEFAULT_THEME;
  const categoriasPorRama = state.categoriasPorRama || DEFAULT_CATEGORIAS_POR_RAMA;
  const cuotasBaseState = state.cuotasBase || { Infantil: 25000, Juvenil: 30000 };
  const torneosState = state.torneos || [];
  const comunicadosState = state.comunicados || [];

  const renderEscudoClub = (sizeClass = 'w-11 h-11') => (
    <div
      style={{ backgroundColor: themeColors.azul, borderColor: themeColors.amarillo }}
      className={`${sizeClass} rounded-2xl border-2 flex items-center justify-center shadow overflow-hidden shrink-0`}
    >
      {state.clubConfig?.escudoDataUrl ? (
        <img
          src={state.clubConfig.escudoDataUrl}
          alt="Escudo Ferra FC"
          className="w-full h-full object-contain p-1"
        />
      ) : (
        <Shield style={{ color: themeColors.amarillo }} className="w-6 h-6" />
      )}
    </div>
  );

  const exportarExcelCSV = () => {
    const encabezados = [
      'Fecha Pago', 'Jugador', 'Rama', 'Categoria', 'Mes Abonado',
      'Monto ARS', 'Formato', 'Estado', 'Archivo Drive'
    ];
    const filas = (state.comprobantes || []).map((c) => [
      c.fechaPago,
      `"${c.apellidoNombre}"`,
      c.rama,
      c.categoria,
      c.mesAbona,
      c.monto,
      c.formato,
      c.estado,
      `"${c.archivoNombreRenombrado}"`
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [encabezados.join(';'), ...filas.map((r) => r.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `FerraFC_Pagos_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Planilla exportada en formato Excel (.csv).');
  };

  const [sesion, setSesion] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const [loginTab, setLoginTab] = useState('familias');
  const [famAuthMode, setFamAuthMode] = useState('login');
  const [famLoginEmail, setFamLoginEmail] = useState('');
  const [famLoginPin, setFamLoginPin] = useState('');

  const [regApellido, setRegApellido] = useState('');
  const [regResponsable, setRegResponsable] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regTelefono, setRegTelefono] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regJugadores, setRegJugadores] = useState([
    { nombre: '', rama: 'Infantil', categoria: '2015' }
  ]);

  const [profeUsuario, setProfeUsuario] = useState('');
  const [profePassword, setProfePassword] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');

  const [nuevoComunicadoTitulo, setNuevoComunicadoTitulo] = useState('');
  const [nuevoComunicadoTexto, setNuevoComunicadoTexto] = useState('');

  // Editor de Mini-Fixture en Control Maestro
  const [editTorneoId, setEditTorneoId] = useState('');
  const [nuevoTorneoNombre, setNuevoTorneoNombre] = useState('');
  const [nuevoTorneoRama, setNuevoTorneoRama] = useState('Infantil');
  const [nuevoTorneoRival, setNuevoTorneoRival] = useState('');
  const [nuevoTorneoCondicion, setNuevoTorneoCondicion] = useState('Local');
  const [nuevoTorneoSede, setNuevoTorneoSede] = useState('');
  const [nuevoTorneoFecha, setNuevoTorneoFecha] = useState('');
  const [nuevoTorneoIndum, setNuevoTorneoIndum] = useState('');
  const [nuevoTorneoProfe, setNuevoTorneoProfe] = useState('');
  const [nuevoHorarioCat, setNuevoHorarioCat] = useState('');
  const [nuevoHorarioCitacion, setNuevoHorarioCitacion] = useState('');
  const [nuevoHorarioInicio, setNuevoHorarioInicio] = useState('');

  const [nuevaCatRama, setNuevaCatRama] = useState('Infantil');
  const [nuevaCatValor, setNuevaCatValor] = useState('');

  const [asistenteAbierto, setAsistenteAbierto] = useState(false);
  const [asistenteInput, setAsistenteInput] = useState('');
  const [buscandoWebIA, setBuscandoWebIA] = useState(false);

  const [execAiConfig, setExecAiConfig] = useState({
    version: 'v3.0-Ejecutivo-Web',
    modoProactivo: true,
    reglasAprendidas: [
      'Combinar estado en tiempo real de Firestore/Sheets con consulta web',
      'Priorizar alerta de cuotas impagas desde el 1° de cada mes'
    ],
    historialActualizaciones: []
  });

  const [chatFamilias, setChatFamilias] = useState([
    {
      id: 'fam-bot-1',
      emisor: 'bot',
      texto:
        '¡Hola! Soy el Chatbot de Familias de Ferra FC. Consultame sobre cuotas (impagas desde el 1° de cada mes hasta abonarse), datos de pago, comprobantes PDF o JPG y horarios de los sábados.'
    }
  ]);

  const [chatProfesIA, setChatProfesIA] = useState([
    {
      id: 'prof-bot-1',
      emisor: 'bot',
      texto:
        '¡Hola! Soy tu Asistente Metodológico IA. Pedime ejercicios, bloques o una sesión completa indicando rama (Infantil o Juvenil), categoría y objetivo.',
      sugerenciaSesion: null
    }
  ]);

  const [chatEjecutivo, setChatEjecutivo] = useState([
    {
      id: 'exec-bot-1',
      emisor: 'bot',
      texto:
        'Hola. Soy tu Asistente Ejecutivo Pro (v3.0-Ejecutivo-Web). Cruzo los datos en tiempo real de tu nube Firestore y planilla Sheets con búsquedas en la web para darte respuestas y propuestas accionables.',
      accionesPendientes: []
    }
  ]);

  const sincronizarFirebaseAuth = async (email, password, claveProfe = '', modo = 'login') => {
    if (!authHelperInstance || !email || !password) return null;
    try {
      const res =
        modo === 'register'
          ? await authHelperInstance.registroConCorreo(email, password, claveProfe)
          : await authHelperInstance.loginConCorreo(email, password, claveProfe);
      setUsuarioAuth(res.user);
      if (res.rol) setRolFirestore(res.rol);
      return res;
    } catch (err) {
      return null;
    }
  };

  const handleFamiliaLogin = async (e) => {
    e.preventDefault();
    const found = (state.families || []).find(
      (f) =>
        f.email.trim().toLowerCase() === famLoginEmail.trim().toLowerCase() &&
        f.pin.trim() === famLoginPin.trim()
    );
    if (!found) {
      showToast('Correo o clave familiar incorrectos.', 'error');
      return;
    }
    await sincronizarFirebaseAuth(famLoginEmail.trim(), famLoginPin.trim(), '', 'login');
    setSesion({ role: 'familia', familyId: found.id });
    showToast(`Bienvenida, Familia ${found.apellido}.`);
  };

  const handleFamiliaRegister = async (e) => {
    e.preventDefault();
    if (!regApellido.trim() || !regEmail.trim() || !regPin.trim()) {
      showToast('Completá apellido familiar, correo y clave.', 'error');
      return;
    }
    const jugadoresValidos = regJugadores
      .filter((j) => j.nombre.trim())
      .map((j, idx) => ({
        id: `jug-${Date.now()}-${idx}`,
        nombre: j.nombre.trim(),
        rama: j.rama,
        categoria: j.categoria,
        presente: true,
        cuotaAlDia: false
      }));

    if (jugadoresValidos.length === 0) {
      showToast('Agregá al menos un jugador.', 'error');
      return;
    }

    const nuevaFamilia = {
      id: `fam-${Date.now()}`,
      apellido: regApellido.trim(),
      responsable: regResponsable.trim() || `Familia ${regApellido.trim()}`,
      email: regEmail.trim().toLowerCase(),
      telefono: regTelefono.trim(),
      pin: regPin.trim(),
      beneficioSecreto: 'ninguno',
      jugadores: jugadoresValidos
    };

    await sincronizarFirebaseAuth(regEmail.trim(), regPin.trim(), '', 'register');

    setState((prev) => ({
      ...prev,
      families: [...(prev.families || []), nuevaFamilia]
    }));

    setSesion({ role: 'familia', familyId: nuevaFamilia.id });
    setRegApellido('');
    setRegResponsable('');
    setRegEmail('');
    setRegTelefono('');
    setRegPin('');
    setRegJugadores([{ nombre: '', rama: 'Infantil', categoria: '2015' }]);
    showToast(`Familia ${nuevaFamilia.apellido} registrada.`);
  };

  const handleProfeLogin = async (e) => {
    e.preventDefault();
    const userClean = profeUsuario.trim().toLowerCase();
    const esValido =
      userClean === 'cristian' ||
      userClean === 'gabriel' ||
      userClean === 'cristian gabriel';

    if (esValido && profePassword.trim() === 'ferra2026') {
      const nombreFormateado =
        userClean === 'gabriel'
          ? 'Profe Gabriel'
          : userClean === 'cristian'
          ? 'Profe Cristian'
          : 'Cristian Gabriel';
      const correoProfe = `${userClean.replace(/\s+/g, '.')}@ferrafc.local`;
      await sincronizarFirebaseAuth(correoProfe, profePassword.trim(), '', 'login');
      setSesion({ role: 'profe', usuario: nombreFormateado });
      setProfePassword('');
      showToast(`Acceso concedido a ${nombreFormateado}.`);
    } else {
      showToast('Credenciales inválidas.', 'error');
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (adminPinInput.trim() === '1234') {
      await sincronizarFirebaseAuth('maestro.matias@ferrafc.local', 'ferraMaestro1234', '', 'login');
      setSesion({ role: 'admin', perfil: 'Matías (Control Maestro)' });
      setAdminPinInput('');
      showToast('Control Maestro habilitado.');
    } else if (adminPinInput.trim() === '5678') {
      await sincronizarFirebaseAuth('maestro.admin@ferrafc.local', 'ferraMaestro5678', '', 'login');
      setSesion({ role: 'admin', perfil: 'Administración (Control Maestro)' });
      setAdminPinInput('');
      showToast('Control Maestro habilitado.');
    } else {
      showToast('PIN incorrecto.', 'error');
    }
  };

  const handleCerrarSesion = async () => {
    if (authHelperInstance) {
      try {
        await authHelperInstance.cerrarSesion();
      } catch (err) {
        // Ignorar error de cierre de sesión local
      }
    }
    setUsuarioAuth(null);
    setRolFirestore('familia');
    setSesion(null);
  };

  const todosLosJugadores = useMemo(() => {
    return (state.families || []).flatMap((fam) =>
      (fam.jugadores || []).map((j) => ({
        ...j,
        familyId: fam.id,
        apellidoFamilia: fam.apellido,
        beneficioSecreto: fam.beneficioSecreto,
        cuotaEstablecida: calcularCuotaEstablecidaJugador(
          j,
          fam.jugadores,
          fam.beneficioSecreto,
          cuotasBaseState
        )
      }))
    );
  }, [state.families, cuotasBaseState]);

  const enviarMensajeAsistente = async (textoCrudo) => {
    const q = textoCrudo.trim();
    if (!q || !sesion) return;
    const lower = q.toLowerCase();

    if (sesion.role === 'familia') {
      const userMsg = { id: `u-${Date.now()}`, emisor: 'user', texto: q };
      const esTemaRestringido =
        lower.includes('contrase') || lower.includes('clave') || lower.includes('pin') ||
        lower.includes('password') || lower.includes('control maestro') || lower.includes('admin') ||
        lower.includes('beneficio') || lower.includes('invisible') || lower.includes('2x1') ||
        lower.includes('3x2') || lower.includes('beca') || lower.includes('descuento') ||
        lower.includes('webhook') || lower.includes('apps script');

      let respuesta = '';
      if (esTemaRestringido) {
        respuesta = 'No tengo autorización para informar claves, accesos internos ni criterios administrativos de aranceles.';
      } else if (lower.includes('impag') || lower.includes('cuota') || lower.includes('pag') || lower.includes('1°')) {
        respuesta = `Desde el 1° de ${infoMes.mesNombre}, las cuotas figuran como "${infoMes.leyendaImpaga}" hasta que se abone y se verifique el comprobante.`;
      } else if (lower.includes('alias') || lower.includes('cbu') || lower.includes('transfer')) {
        respuesta = `Alias: "${state.clubConfig?.alias || 'No configurado'}" • CBU: "${state.clubConfig?.cbu || 'No configurado'}" (Titular: ${state.clubConfig?.titular || 'Ferra FC'}).`;
      } else if (lower.includes('comprobante') || lower.includes('subir') || lower.includes('pdf') || lower.includes('jpg')) {
        respuesta = 'Entrá a "Subir Comprobante (PDF / JPG)", elegí el jugador y el mes abonado, adjuntá el archivo y envialo.';
      } else if (lower.includes('sabado') || lower.includes('sábado') || lower.includes('fixture') || lower.includes('horario')) {
        respuesta = torneosState.length
          ? torneosState.map((t) => `• ${t.nombre}: vs. ${t.rival} (${t.fecha}) en ${t.sede}`).join('\n')
          : 'Todavía no hay partidos cargados en el mini-fixture para esta jornada.';
      } else {
        respuesta = `Consultá por cuotas, datos de pago, comprobantes o el mini-fixture del sábado.`;
      }

      setChatFamilias((prev) => [...prev, userMsg, { id: `b-${Date.now() + 1}`, emisor: 'bot', texto: respuesta }]);
      setAsistenteInput('');
      return;
    }

    if (sesion.role === 'profe') {
      const userMsg = { id: `u-${Date.now()}`, emisor: 'user', texto: q, sugerenciaSesion: null };
      const esJuvenil = lower.includes('juvenil') || lower.includes('2008') || lower.includes('2009') || lower.includes('2010') || lower.includes('2011') || lower.includes('2012');
      const ramaDetectada = esJuvenil ? 'Juvenil' : 'Infantil';
      const catDetectada = esJuvenil ? (categoriasPorRama.Juvenil?.[0] || '2010') : (categoriasPorRama.Infantil?.[0] || '2015');

      const sugerencia = {
        rama: ramaDetectada,
        categoria: catDetectada,
        objetivo: `Propuesta Metodológica IA: ${q}`,
        calentamiento: ramaDetectada === 'Infantil'
          ? '15 min — Juego con pelota, coordinación y conducciones.'
          : '15 min — Activación neuromuscular, movilidad y rondo posicional.',
        partePrincipal: ramaDetectada === 'Infantil'
          ? '30 min — Circuito de pase, control orientado y definición + partidos reducidos.'
          : '35 min — Transiciones defensa-ataque, presión tras pérdida y cierre táctico.',
        vueltaCalma: '12 min — Caminata, elongación guiada y cierre de consignas.'
      };

      setChatProfesIA((prev) => [
        ...prev,
        userMsg,
        {
          id: `b-${Date.now() + 1}`,
          emisor: 'bot',
          texto: `Propuesta para ${sugerencia.rama} (Cat. ${sugerencia.categoria}):`,
          sugerenciaSesion: sugerencia
        }
      ]);
      setAsistenteInput('');
      return;
    }

    if (sesion.role === 'admin') {
      const userMsg = { id: `u-${Date.now()}`, emisor: 'user', texto: q, accionesPendientes: [] };
      setChatEjecutivo((prev) => [...prev, userMsg]);
      setAsistenteInput('');
      setBuscandoWebIA(true);

      const pendientesCount = (state.comprobantes || []).filter((c) => c.estado === 'Pendiente').length;
      const impagosCount = todosLosJugadores.filter((j) => !j.cuotaAlDia).length;
      const totalRecaudado = (state.comprobantes || [])
        .filter((c) => c.estado !== 'Observado')
        .reduce((acc, c) => acc + Number(c.monto || 0), 0);

      let webResumen = '';
      try {
        const resp = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`);
        if (resp.ok) {
          const data = await resp.json();
          const lines = [];
          if (data.AbstractText) lines.push(data.AbstractText);
          if (Array.isArray(data.RelatedTopics)) {
            data.RelatedTopics.slice(0, 3).forEach((item) => {
              if (item && item.Text) lines.push(`• ${item.Text}`);
            });
          }
          if (lines.length) webResumen = `\n\n🌐 Resultados web:\n${lines.join('\n')}`;
        }
      } catch (e) {
        webResumen = '';
      }

      const resumenClub = `📊 Estado del club (${infoMes.mesNombre} ${infoMes.anio}): ${todosLosJugadores.length} jugadores (${impagosCount} impagos desde el 1°), ${formatARS(totalRecaudado)} recaudados y ${pendientesCount} comprobante(s) pendientes.`;
      const accionesPendientes = [];
      if (lower.includes('impag') || lower.includes('pago') || lower.includes('cuota')) {
        accionesPendientes.push({ id: 'habilitar-edicion-pagos', label: 'Abrir Registro de Pagos' });
      }
      if (lower.includes('fixture') || lower.includes('jornada') || lower.includes('partido')) {
        accionesPendientes.push({ id: 'abrir-fixture', label: 'Abrir Editor del Mini-Fixture' });
      }

      setChatEjecutivo((prev) => [
        ...prev,
        {
          id: `b-${Date.now() + 2}`,
          emisor: 'bot',
          texto: `${resumenClub}${webResumen || '\n\n🌐 No se obtuvieron extractos externos directos para esa consulta; podés reformular o ampliar los términos.'}`,
          accionesPendientes
        }
      ]);
      setBuscandoWebIA(false);
    }
  };

  const ejecutarAccionAutorizada = (accionId) => {
    if (accionId === 'habilitar-edicion-pagos') {
      setGuardianSoloLectura(false);
      setAdminTab('sheets');
    } else if (accionId === 'abrir-fixture') {
      setGuardianSoloLectura(false);
      setAdminTab('fixture');
    }
  };

  const familiaActiva = useMemo(
    () => (state.families || []).find((f) => f.id === sesion?.familyId) || null,
    [state.families, sesion]
  );

  const [familiaTab, setFamiliaTab] = useState('cuotas');
  const [nuevoJugadorNombre, setNuevoJugadorNombre] = useState('');
  const [nuevoJugadorRama, setNuevoJugadorRama] = useState('Infantil');
  const [nuevoJugadorCat, setNuevoJugadorCat] = useState('2015');

  const [compJugadorId, setCompJugadorId] = useState('');
  const [compFechaPago, setCompFechaPago] = useState(() => new Date().toISOString().slice(0, 10));
  const [compMesAbona, setCompMesAbona] = useState(() => infoMes.mesNombre);
  const [compMedioPago, setCompMedioPago] = useState('Transferencia / Mercado Pago');
  const [compFormato, setCompFormato] = useState('PDF');
  const [archivoData, setArchivoData] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (familiaActiva?.jugadores?.length) {
      const existe = familiaActiva.jugadores.some((j) => j.id === compJugadorId);
      if (!existe) setCompJugadorId(familiaActiva.jugadores[0].id);
    }
  }, [familiaActiva, compJugadorId]);

  const jugadorSeleccionadoComp = useMemo(() => {
    if (!familiaActiva?.jugadores?.length) return null;
    return familiaActiva.jugadores.find((j) => j.id === compJugadorId) || familiaActiva.jugadores[0];
  }, [familiaActiva, compJugadorId]);

  const cuotaEstablecidaSeleccionado = useMemo(() => {
    if (!familiaActiva || !jugadorSeleccionadoComp) return cuotasBaseState.Infantil;
    return calcularCuotaEstablecidaJugador(
      jugadorSeleccionadoComp,
      familiaActiva.jugadores,
      familiaActiva.beneficioSecreto,
      cuotasBaseState
    );
  }, [familiaActiva, jugadorSeleccionadoComp, cuotasBaseState]);

  const drivePreview = useMemo(() => {
    const rama = jugadorSeleccionadoComp?.rama || 'Infantil';
    const categoria = jugadorSeleccionadoComp?.categoria || '2015';
    const apellidoNombre = jugadorSeleccionadoComp?.nombre || `Jugador ${familiaActiva?.apellido || ''}`;
    const anio = (compFechaPago || new Date().toISOString().slice(0, 10)).slice(0, 4);
    const ramaCarpeta = rama === 'Juvenil' ? 'Juveniles' : 'Infantiles';
    const nombreLimpio = sanitizarSegmento(apellidoNombre);
    const mesLimpio = sanitizarSegmento(compMesAbona || 'Mes');
    const ext = compFormato === 'Imagen JPG' ? 'jpg' : 'pdf';
    const nombreArchivo = `${compFechaPago}_${nombreLimpio}_${mesLimpio}.${ext}`;
    const rutaCarpeta = `Comprobantes_Pagos / ${anio} / ${ramaCarpeta} / Categoria_${categoria}`;
    return { rama, categoria, apellidoNombre, anio, ramaCarpeta, nombreArchivo, rutaCarpeta };
  }, [jugadorSeleccionadoComp, familiaActiva, compFechaPago, compMesAbona, compFormato]);

  const procesarArchivoSubido = (file) => {
    if (!file) return;
    const esPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const esJpg = file.type === 'image/jpeg' || file.type === 'image/jpg' || file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg');
    if (!esPdf && !esJpg && !file.type.startsWith('image/')) {
      showToast('Solo se admiten comprobantes en PDF o Imagen JPG.', 'error');
      return;
    }
    setCompFormato(esPdf ? 'PDF' : 'Imagen JPG');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      setArchivoData({
        name: file.name,
        mimeType: file.type || (esPdf ? 'application/pdf' : 'image/jpeg'),
        base64,
        previewUrl: dataUrl
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAgregarJugadorFamilia = (e) => {
    e.preventDefault();
    if (!familiaActiva || !nuevoJugadorNombre.trim()) return;
    const nuevoJug = {
      id: `jug-${Date.now()}`,
      nombre: nuevoJugadorNombre.trim(),
      rama: nuevoJugadorRama,
      categoria: nuevoJugadorCat,
      presente: true,
      cuotaAlDia: false
    };
    setState((prev) => ({
      ...prev,
      families: (prev.families || []).map((f) =>
        f.id === familiaActiva.id ? { ...f, jugadores: [...(f.jugadores || []), nuevoJug] } : f
      )
    }));
    setNuevoJugadorNombre('');
    showToast(`${nuevoJug.nombre} agregado.`);
  };

  const handleEnviarComprobanteFamilia = async (e) => {
    e.preventDefault();
    if (!familiaActiva || !jugadorSeleccionadoComp) return;

    const nuevoComprobante = {
      id: `comp-${Date.now()}`,
      familyId: familiaActiva.id,
      rama: drivePreview.rama,
      categoria: drivePreview.categoria,
      apellidoNombre: drivePreview.apellidoNombre,
      emailFamilia: familiaActiva.email,
      fechaPago: compFechaPago,
      mesAbona: compMesAbona,
      medioPago: compMedioPago,
      monto: cuotaEstablecidaSeleccionado,
      formato: compFormato,
      archivoNombreRenombrado: drivePreview.nombreArchivo,
      rutaDrive: `${drivePreview.rutaCarpeta.replace(/\s\/\s/g, '/')}/${drivePreview.nombreArchivo}`,
      estado: 'Pendiente',
      previewDataUrl: archivoData?.previewUrl || ''
    };

    if (state.clubConfig?.webhookUrl?.trim()) {
      try {
        await fetch(state.clubConfig.webhookUrl.trim(), {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...nuevoComprobante,
            fileBase64: archivoData?.base64 || '',
            mimeType: archivoData?.mimeType || 'application/pdf'
          })
        });
      } catch (err) {
        // Continúa guardando en estado y nube
      }
    }

    setState((prev) => ({
      ...prev,
      comprobantes: [nuevoComprobante, ...(prev.comprobantes || [])]
    }));
    setArchivoData(null);
    showToast('Comprobante enviado y sincronizado.');
  };

  const [profeTab, setProfeTab] = useState('plantel');
  const [profeFiltroRama, setProfeFiltroRama] = useState('Todas');
  const [profeFiltroCat, setProfeFiltroCat] = useState('Todas');

  const toggleAsistenciaJugador = (familyId, jugadorId) => {
    setState((prev) => ({
      ...prev,
      families: (prev.families || []).map((f) => {
        if (f.id !== familyId) return f;
        return {
          ...f,
          jugadores: (f.jugadores || []).map((j) =>
            j.id === jugadorId ? { ...j, presente: !j.presente } : j
          )
        };
      })
    }));
    showToast('Asistencia actualizada.');
  };

  const [planRama, setPlanRama] = useState('Infantil');
  const [planCat, setPlanCat] = useState('2015');
  const [planObjetivo, setPlanObjetivo] = useState('');
  const [planCalentamiento, setPlanCalentamiento] = useState('');
  const [planPrincipal, setPlanPrincipal] = useState('');
  const [planVueltaCalma, setPlanVueltaCalma] = useState('');

  const handleGuardarSesionPlanificada = (e) => {
    e.preventDefault();
    const nueva = {
      id: `ses-${Date.now()}`,
      fecha: new Date().toLocaleDateString('es-AR'),
      rama: planRama,
      categoria: planCat,
      profe: sesion?.usuario || 'Profesor',
      objetivo: planObjetivo.trim() || 'Entrenamiento',
      calentamiento: planCalentamiento.trim(),
      partePrincipal: planPrincipal.trim(),
      vueltaCalma: planVueltaCalma.trim()
    };
    setState((prev) => ({
      ...prev,
      sesionesIA: [nueva, ...(prev.sesionesIA || [])]
    }));
    showToast('Sesión guardada.');
  };

  const [torneoWhatsappId, setTorneoWhatsappId] = useState('');
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  useEffect(() => {
    if (torneosState.length && !torneosState.some((t) => t.id === torneoWhatsappId)) {
      setTorneoWhatsappId(torneosState[0].id);
    }
  }, [torneosState, torneoWhatsappId]);

  const mensajeWhatsapp = useMemo(() => {
    const t = torneosState.find((x) => x.id === torneoWhatsappId);
    if (!t) return '';
    const detalleHorarios = (t.horarios || [])
      .map((h) => `• *${h.cat}*: Citación ${h.citacion} | Partido ${h.inicio}`)
      .join('\n');
    return `⚽ *FERRA FC — RECORDATORIO DE MIÉRCOLES* ⚽\n\n🏆 *${t.nombre}*\n📅 ${t.fecha}\n🆚 Rival: *${t.rival}* (${t.condicion})\n📍 Sede: ${t.sede}\n👕 Indumentaria: ${t.indumentaria}\n👨‍🏫 Profe: ${t.profeCargo}\n\n⏰ *CITACIONES:*\n${detalleHorarios}\n\n🪪 DNI físico obligatorio.`;
  }, [torneoWhatsappId, torneosState]);

  const [adminTab, setAdminTab] = useState('beneficios');
  const [guardianSoloLectura, setGuardianSoloLectura] = useState(false);
  const [busquedaSheets, setBusquedaSheets] = useState('');
  const [filtroRamaSheets, setFiltroRamaSheets] = useState('Todas');
  const [selectedDriveFolder, setSelectedDriveFolder] = useState('Todas');
  const [modalDetalle, setModalDetalle] = useState(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const kpis = useMemo(() => {
    const totalJugadores = todosLosJugadores.length;
    const impagosCount = todosLosJugadores.filter((j) => !j.cuotaAlDia).length;
    const totalRecaudado = (state.comprobantes || [])
      .filter((c) => c.estado !== 'Observado')
      .reduce((acc, c) => acc + Number(c.monto || 0), 0);
    const totalInfantil = (state.comprobantes || [])
      .filter((c) => c.rama === 'Infantil' && c.estado !== 'Observado')
      .reduce((acc, c) => acc + Number(c.monto || 0), 0);
    const totalJuvenil = (state.comprobantes || [])
      .filter((c) => c.rama === 'Juvenil' && c.estado !== 'Observado')
      .reduce((acc, c) => acc + Number(c.monto || 0), 0);
    return { totalJugadores, impagosCount, totalRecaudado, totalInfantil, totalJuvenil };
  }, [todosLosJugadores, state.comprobantes]);

  const asignarBeneficioSecreto = (familyId, nuevoBeneficio) => {
    if (guardianSoloLectura) {
      showToast('Activá "Edición Habilitada" en Guardián.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      families: (prev.families || []).map((f) =>
        f.id === familyId ? { ...f, beneficioSecreto: nuevoBeneficio } : f
      )
    }));
    showToast('Beneficio actualizado.');
  };

  const cambiarEstadoComprobante = (id, nuevoEstado) => {
    if (guardianSoloLectura) {
      showToast('Activá "Edición Habilitada" en Guardián.', 'error');
      return;
    }
    const compObjetivo = (state.comprobantes || []).find((c) => c.id === id);
    setState((prev) => ({
      ...prev,
      comprobantes: (prev.comprobantes || []).map((c) =>
        c.id === id ? { ...c, estado: nuevoEstado } : c
      ),
      families: compObjetivo
        ? (prev.families || []).map((f) => {
            if (f.id !== compObjetivo.familyId) return f;
            return {
              ...f,
              jugadores: (f.jugadores || []).map((j) =>
                j.nombre === compObjetivo.apellidoNombre
                  ? { ...j, cuotaAlDia: nuevoEstado === 'Verificado' }
                  : j
              )
            };
          })
        : prev.families
    }));
    showToast(`Estado actualizado a "${nuevoEstado}".`);
  };

  const handleCrearTorneo = (e) => {
    e.preventDefault();
    if (guardianSoloLectura) {
      showToast('Activá "Edición Habilitada" en Guardián.', 'error');
      return;
    }
    if (!nuevoTorneoNombre.trim() || !nuevoTorneoRival.trim()) return;
    const nuevo = {
      id: `torneo-${Date.now()}`,
      nombre: nuevoTorneoNombre.trim(),
      rama: nuevoTorneoRama,
      rival: nuevoTorneoRival.trim(),
      condicion: nuevoTorneoCondicion,
      sede: nuevoTorneoSede.trim(),
      fecha: nuevoTorneoFecha.trim(),
      indumentaria: nuevoTorneoIndum.trim(),
      profeCargo: nuevoTorneoProfe.trim(),
      horarios: []
    };
    setState((prev) => ({
      ...prev,
      torneos: [...(prev.torneos || []), nuevo]
    }));
    setEditTorneoId(nuevo.id);
    setNuevoTorneoNombre('');
    setNuevoTorneoRival('');
    setNuevoTorneoSede('');
    setNuevoTorneoFecha('');
    setNuevoTorneoIndum('');
    setNuevoTorneoProfe('');
    showToast('Partido/torneo agregado al mini-fixture.');
  };

  const torneoEnEdicion = useMemo(
    () => torneosState.find((t) => t.id === editTorneoId) || torneosState[0] || null,
    [torneosState, editTorneoId]
  );

  const actualizarCampoTorneo = (torneoId, campo, valor) => {
    if (guardianSoloLectura) return;
    setState((prev) => ({
      ...prev,
      torneos: (prev.torneos || []).map((t) => (t.id === torneoId ? { ...t, [campo]: valor } : t))
    }));
  };

  if (!sesion) {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-md">
            <div
              style={
                toast.type === 'error'
                  ? undefined
                  : { backgroundColor: themeColors.negro, color: themeColors.amarillo, borderColor: themeColors.amarillo }
              }
              className={`px-4 py-3 rounded-2xl shadow-2xl border-2 flex items-center gap-2 text-xs sm:text-sm font-bold ${
                toast.type === 'error' ? 'bg-rose-950 text-rose-100 border-rose-500' : ''
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
              ) : (
                <CheckCircle2 style={{ color: themeColors.amarillo }} className="w-5 h-5 shrink-0" />
              )}
              <span>{toast.msg}</span>
            </div>
          </div>
        )}

        <header
          style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }}
          className="text-white border-b-4 shadow-lg"
        >
          <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {renderEscudoClub('w-12 h-12')}
              <div>
                <h1 className="font-black text-xl tracking-tight">
                  FERRA <span style={{ color: themeColors.amarillo }}>FC</span> (FRFC)
                </h1>
                <p className="text-xs text-blue-200">
                  Portal Oficial • Nube Firestore Sincronizada
                </p>
              </div>
            </div>
            <span
              style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo, borderColor: themeColors.amarillo }}
              className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1 rounded-full border"
            >
              <Cloud className="w-3.5 h-3.5" /> {cloudStatus === 'sincronizado' ? 'Nube Activa' : 'Modo Local'}
            </span>
          </div>
        </header>

        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 space-y-6">
          <div className="grid grid-cols-3 gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
            {[
              { id: 'familias', label: 'Familias', icon: Users },
              { id: 'profesores', label: 'Profesores', icon: Trophy },
              { id: 'control', label: 'Control Maestro', icon: Lock }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = loginTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLoginTab(tab.id)}
                  style={
                    active
                      ? { backgroundColor: tab.id === 'control' ? themeColors.negro : themeColors.azul, color: themeColors.amarillo }
                      : undefined
                  }
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    active ? 'shadow' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {tab.label}
                </button>
              );
            })}
          </div>

          {loginTab === 'familias' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 style={{ color: themeColors.azul }} className="font-black text-lg">Portal Familias</h2>
                  <p className="text-xs text-slate-500">Iniciá sesión o registrá tu familia.</p>
                </div>
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setFamAuthMode('login')}
                    style={famAuthMode === 'login' ? { backgroundColor: themeColors.negro, color: themeColors.amarillo } : undefined}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${famAuthMode === 'login' ? '' : 'text-slate-600'}`}
                  >
                    Ingresar
                  </button>
                  <button
                    type="button"
                    onClick={() => setFamAuthMode('register')}
                    style={famAuthMode === 'register' ? { backgroundColor: themeColors.negro, color: themeColors.amarillo } : undefined}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${famAuthMode === 'register' ? '' : 'text-slate-600'}`}
                  >
                    Registrarse
                  </button>
                </div>
              </div>

              {famAuthMode === 'login' ? (
                <form onSubmit={handleFamiliaLogin} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Correo Electrónico Familiar</label>
                    <input
                      type="email"
                      required
                      value={famLoginEmail}
                      onChange={(e) => setFamLoginEmail(e.target.value)}
                      className="w-full border-2 border-slate-200 focus:border-blue-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Clave Familiar</label>
                    <input
                      type="password"
                      required
                      value={famLoginPin}
                      onChange={(e) => setFamLoginPin(e.target.value)}
                      className="w-full border-2 border-slate-200 focus:border-blue-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                    className="w-full font-black py-3 rounded-2xl text-sm shadow cursor-pointer"
                  >
                    Ingresar al Portal Familias
                  </button>
                </form>
              ) : (
                <form onSubmit={handleFamiliaRegister} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Apellido Familiar *</label>
                      <input type="text" required value={regApellido} onChange={(e) => setRegApellido(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm outline-none" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Adulto Responsable</label>
                      <input type="text" value={regResponsable} onChange={(e) => setRegResponsable(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm outline-none" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Correo Electrónico *</label>
                      <input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm outline-none" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Clave Familiar *</label>
                      <input type="password" required value={regPin} onChange={(e) => setRegPin(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm outline-none" />
                    </div>
                  </div>

                  <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span style={{ color: themeColors.azul }} className="font-black">Jugadores de la Familia</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRegJugadores((prev) => [...prev, { nombre: '', rama: 'Infantil', categoria: categoriasPorRama.Infantil?.[0] || '2015' }])
                        }
                        style={{ backgroundColor: themeColors.amarillo, color: themeColors.negro }}
                        className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Agregar jugador
                      </button>
                    </div>
                    {regJugadores.map((jug, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Apellido y Nombre"
                          value={jug.nombre}
                          onChange={(e) => {
                            const copia = [...regJugadores];
                            copia[idx].nombre = e.target.value;
                            setRegJugadores(copia);
                          }}
                          className="border border-slate-300 rounded-xl px-2.5 py-2 text-xs bg-white"
                        />
                        <select
                          value={jug.rama}
                          onChange={(e) => {
                            const copia = [...regJugadores];
                            copia[idx].rama = e.target.value;
                            copia[idx].categoria = categoriasPorRama[e.target.value]?.[0] || '2015';
                            setRegJugadores(copia);
                          }}
                          className="border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white"
                        >
                          <option value="Infantil">Infantil</option>
                          <option value="Juvenil">Juvenil</option>
                        </select>
                        <select
                          value={jug.categoria}
                          onChange={(e) => {
                            const copia = [...regJugadores];
                            copia[idx].categoria = e.target.value;
                            setRegJugadores(copia);
                          }}
                          className="border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold bg-white"
                        >
                          {(categoriasPorRama[jug.rama] || []).map((c) => (
                            <option key={c} value={c}>Cat. {c}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                    className="w-full font-black py-3 rounded-2xl text-sm shadow cursor-pointer"
                  >
                    Registrar Familia e Ingresar
                  </button>
                </form>
              )}
            </div>
          )}

          {loginTab === 'profesores' && (
            <form onSubmit={handleProfeLogin} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs">
              <div className="border-b border-slate-100 pb-3">
                <h2 style={{ color: themeColors.azul }} className="font-black text-lg">Portal Profesores</h2>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Usuario</label>
                <input
                  type="text"
                  required
                  value={profeUsuario}
                  onChange={(e) => setProfeUsuario(e.target.value)}
                  className="w-full border-2 border-slate-200 focus:border-blue-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Contraseña</label>
                <input
                  type="password"
                  required
                  value={profePassword}
                  onChange={(e) => setProfePassword(e.target.value)}
                  className="w-full border-2 border-slate-200 focus:border-blue-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                className="w-full font-black py-3 rounded-2xl text-sm shadow cursor-pointer"
              >
                Iniciar Sesión
              </button>
            </form>
          )}

          {loginTab === 'control' && (
            <form onSubmit={handleAdminLogin} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs">
              <div className="border-b border-slate-100 pb-3">
                <h2 style={{ color: themeColors.negro }} className="font-black text-lg">Control Maestro (FRFC)</h2>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Código de Acceso</label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  className="w-full border-2 border-slate-200 focus:border-blue-800 rounded-xl px-3.5 py-2.5 text-sm font-mono tracking-widest outline-none"
                />
              </div>
              <button
                type="submit"
                style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo }}
                className="w-full font-black py-3 rounded-2xl text-sm shadow cursor-pointer"
              >
                Ingresar
              </button>
            </form>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md">
          <div
            style={
              toast.type === 'error'
                ? undefined
                : { backgroundColor: themeColors.negro, color: themeColors.amarillo, borderColor: themeColors.amarillo }
            }
            className={`px-4 py-3 rounded-2xl shadow-2xl border-2 flex items-center gap-2 text-xs sm:text-sm font-bold ${
              toast.type === 'error' ? 'bg-rose-950 text-rose-100 border-rose-500' : ''
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 style={{ color: themeColors.amarillo }} className="w-5 h-5 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      <header
        style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }}
        className="sticky top-0 z-40 text-white border-b-4 shadow-lg"
      >
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {renderEscudoClub('w-11 h-11')}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-lg tracking-tight">
                  FERRA <span style={{ color: themeColors.amarillo }}>FC</span> (FRFC)
                </span>
                <span
                  style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo, borderColor: themeColors.amarillo }}
                  className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border"
                >
                  {sesion.role === 'familia'
                    ? `Familia ${familiaActiva?.apellido || ''}`
                    : sesion.role === 'profe'
                    ? sesion.usuario
                    : sesion.perfil}
                </span>
              </div>
              <p className="text-xs text-blue-200">
                {cloudStatus === 'sincronizado'
                  ? `Sincronizado en tiempo real con Firebase${usuarioAuth ? ` • Rol: ${rolFirestore}` : ''}`
                  : 'Almacenamiento local'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCerrarSesion}
            style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo, borderColor: themeColors.amarillo }}
            className="border px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Cerrar Sesión
          </button>
        </div>
      </header>

      {/* VISTA FAMILIAS */}
      {sesion.role === 'familia' && familiaActiva && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
          {(familiaActiva.jugadores || []).some((j) => !j.cuotaAlDia) && (
            <div className="bg-rose-950 text-white border-2 border-rose-500 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-rose-400 shrink-0" />
                <p className="font-black text-xs sm:text-sm uppercase tracking-wide text-rose-200">
                  {infoMes.leyendaImpaga}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFamiliaTab('comprobante')}
                style={{ backgroundColor: themeColors.amarillo, color: themeColors.negro }}
                className="font-black text-xs px-4 py-2 rounded-xl cursor-pointer"
              >
                Informar Pago
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'cuotas', label: 'Cuotas y Mis Jugadores', icon: DollarSign },
              { id: 'comprobante', label: 'Subir Comprobante (PDF / JPG)', icon: Upload },
              { id: 'fixture', label: 'Mini-Fixture del Sábado', icon: Calendar },
              { id: 'comunicados', label: 'Comunicados del Club', icon: Bell }
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFamiliaTab(t.id)}
                  style={familiaTab === t.id ? { backgroundColor: themeColors.azul, color: themeColors.amarillo } : undefined}
                  className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer ${
                    familiaTab === t.id ? 'shadow-md' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {t.label}
                </button>
              );
            })}
          </div>

          {familiaTab === 'cuotas' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 style={{ color: themeColors.azul }} className="font-black text-lg">
                      Cuotas Mensuales — Familia {familiaActiva.apellido}
                    </h2>
                    <p className="text-xs text-slate-500">{infoMes.mesNombre} {infoMes.anio}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Total a Abonar</span>
                    <span style={{ color: themeColors.azul }} className="text-xl font-black">
                      {formatARS(calcularTotalCuotaEstablecidaFamilia(familiaActiva, cuotasBaseState))}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {(familiaActiva.jugadores || []).map((jug) => {
                    const cuotaEstablecida = calcularCuotaEstablecidaJugador(
                      jug,
                      familiaActiva.jugadores,
                      familiaActiva.beneficioSecreto,
                      cuotasBaseState
                    );
                    return (
                      <div
                        key={jug.id}
                        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                          jug.cuotaAlDia ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50/70 border-rose-300'
                        }`}
                      >
                        <div>
                          <p className="font-black text-sm text-slate-900">{jug.nombre}</p>
                          <p className="text-slate-600">Rama {jug.rama} • Categoría {jug.categoria}</p>
                          {!jug.cuotaAlDia && (
                            <p className="text-[11px] font-black text-rose-700 mt-1">{infoMes.leyendaImpaga}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span style={{ color: themeColors.azul }} className="font-black text-sm">
                            {formatARS(cuotaEstablecida)}
                          </span>
                          <span
                            className={`px-3 py-1.5 rounded-full text-[11px] font-black ${
                              jug.cuotaAlDia ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                            }`}
                          >
                            {jug.cuotaAlDia ? 'Cuota al día' : `Impaga (desde 1° ${infoMes.mesNombre})`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(state.clubConfig?.alias || state.clubConfig?.cbu) && (
                  <div
                    style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }}
                    className="text-white border-2 rounded-2xl p-4 text-xs"
                  >
                    <p style={{ color: themeColors.amarillo }} className="font-black">Datos para Transferencia</p>
                    <p className="font-mono mt-0.5">
                      Alias: <strong>{state.clubConfig.alias}</strong> • CBU: <strong>{state.clubConfig.cbu}</strong>
                    </p>
                  </div>
                )}
              </div>

              <form onSubmit={handleAgregarJugadorFamilia} className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs h-fit">
                <h3 style={{ color: themeColors.azul }} className="font-black text-base border-b border-slate-100 pb-2">
                  Agregar Jugador
                </h3>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Apellido y Nombre *</label>
                  <input
                    type="text"
                    required
                    value={nuevoJugadorNombre}
                    onChange={(e) => setNuevoJugadorNombre(e.target.value)}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Rama</label>
                    <select
                      value={nuevoJugadorRama}
                      onChange={(e) => {
                        const r = e.target.value;
                        setNuevoJugadorRama(r);
                        setNuevoJugadorCat(categoriasPorRama[r]?.[0] || '2015');
                      }}
                      className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold bg-white"
                    >
                      <option value="Infantil">Infantil</option>
                      <option value="Juvenil">Juvenil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Categoría</label>
                    <select
                      value={nuevoJugadorCat}
                      onChange={(e) => setNuevoJugadorCat(e.target.value)}
                      className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold bg-white"
                    >
                      {(categoriasPorRama[nuevoJugadorRama] || []).map((c) => (
                        <option key={c} value={c}>Cat. {c}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                  className="w-full font-black py-3 rounded-2xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Sumar Jugador
                </button>
              </form>
            </div>
          )}

          {familiaTab === 'comprobante' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleEnviarComprobanteFamilia} className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs">
                <h2 style={{ color: themeColors.azul }} className="font-black text-lg border-b border-slate-100 pb-3">
                  Subir Comprobante de Pago (PDF o Imagen JPG)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jugador *</label>
                    <select
                      value={compJugadorId}
                      onChange={(e) => setCompJugadorId(e.target.value)}
                      className="w-full border-2 border-slate-200 rounded-xl px-3 py-2.5 font-bold bg-white"
                    >
                      {(familiaActiva.jugadores || []).map((j) => (
                        <option key={j.id} value={j.id}>{j.nombre} ({j.rama} • Cat. {j.categoria})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Cuota Mensual ($)</label>
                    <div style={{ color: themeColors.azul }} className="w-full border-2 border-blue-200 bg-blue-50 rounded-xl px-3.5 py-2.5 font-black text-sm">
                      {formatARS(cuotaEstablecidaSeleccionado)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fecha de Pago</label>
                    <input type="date" value={compFechaPago} onChange={(e) => setCompFechaPago(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold bg-white" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mes que Abona</label>
                    <select value={compMesAbona} onChange={(e) => setCompMesAbona(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold bg-white">
                      {MESES_OPCIONES.map((m) => (<option key={m} value={m}>{m}</option>))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Formato</label>
                    <select value={compFormato} onChange={(e) => setCompFormato(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold bg-white">
                      <option value="PDF">PDF</option>
                      <option value="Imagen JPG">Imagen JPG</option>
                    </select>
                  </div>
                </div>

                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setIsDragging(false); procesarArchivoSubido(e.dataTransfer.files?.[0]); }}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center transition ${
                    isDragging ? 'border-amber-400 bg-amber-50' : 'border-blue-800 bg-blue-50/40'
                  }`}
                >
                  <Upload style={{ color: themeColors.azul }} className="w-8 h-8 mx-auto mb-2" />
                  <p style={{ color: themeColors.azul }} className="font-black text-sm">
                    {archivoData ? `Archivo listo: ${archivoData.name}` : 'Arrastrá o seleccioná comprobante (PDF o JPG)'}
                  </p>
                  <label
                    style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo }}
                    className="mt-3 inline-flex items-center gap-1.5 font-black px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Seleccionar Archivo
                    <input type="file" accept=".pdf,image/jpeg,image/jpg,image/png" onChange={(e) => procesarArchivoSubido(e.target.files?.[0])} className="hidden" />
                  </label>
                </div>

                <button
                  type="submit"
                  style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                  className="w-full font-black py-3.5 rounded-2xl text-sm shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Enviar Comprobante
                </button>
              </form>

              <div
                style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }}
                className="lg:col-span-5 text-white rounded-3xl p-5 border-2 shadow-xl space-y-4 h-fit"
              >
                <span style={{ color: themeColors.amarillo }} className="text-xs font-black uppercase flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4" /> Ruta en Google Drive
                </span>
                <div className="bg-zinc-900 rounded-2xl p-4 border border-zinc-800 font-mono text-xs space-y-2">
                  <div style={{ color: themeColors.amarillo }} className="flex items-center gap-2 font-bold">
                    <Folder className="w-4 h-4 shrink-0" /> {drivePreview.rutaCarpeta}/
                  </div>
                  <div className="pl-4 pt-1">
                    <div style={{ backgroundColor: themeColors.azul, borderColor: themeColors.amarillo }} className="border rounded-xl px-3 py-2 text-white font-bold break-all">
                      {drivePreview.nombreArchivo}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {familiaTab === 'fixture' && (
            <div className="space-y-4">
              {torneosState.length === 0 ? (
                <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-xs text-slate-500">
                  No hay partidos cargados en el mini-fixture.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {torneosState.map((t) => (
                    <div key={t.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3 text-xs">
                      <span style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo }} className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
                        {t.rama} • {t.condicion}
                      </span>
                      <h3 className="font-black text-base text-slate-900">{t.nombre}</h3>
                      <p className="font-bold text-slate-600">vs. {t.rival} • {t.fecha}</p>
                      {t.sede && <p className="text-slate-600 flex items-center gap-1.5"><MapPin style={{ color: themeColors.azul }} className="w-3.5 h-3.5" /> {t.sede}</p>}
                      {t.indumentaria && <p className="text-slate-600 flex items-center gap-1.5"><Shirt style={{ color: themeColors.azul }} className="w-3.5 h-3.5" /> {t.indumentaria}</p>}
                      <div className="space-y-1.5 pt-2">
                        {(t.horarios || []).map((h, idx) => (
                          <div key={idx} className="flex items-center justify-between bg-blue-50 border border-blue-200 px-3.5 py-2 rounded-xl">
                            <span style={{ color: themeColors.azul }} className="font-black">{h.cat}</span>
                            <span>Citación <strong>{h.citacion}</strong> • Inicio {h.inicio}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {familiaTab === 'comunicados' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
              {comunicadosState.length === 0 ? (
                <div className="col-span-full bg-white rounded-3xl p-8 border border-slate-200 text-center text-slate-500">
                  No hay comunicados publicados.
                </div>
              ) : (
                comunicadosState.map((com) => (
                  <div
                    key={com.id}
                    style={{ borderTopColor: com.borde === 'dorado' ? themeColors.amarillo : themeColors.azul }}
                    className="bg-white rounded-3xl p-6 border-t-4 shadow-sm space-y-2"
                  >
                    <h3 className="font-black text-base text-slate-900">{com.titulo}</h3>
                    <p className="text-slate-600 leading-relaxed">{com.texto}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      )}

      {/* VISTA PROFESORES */}
      {sesion.role === 'profe' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'plantel', label: 'Plantel y Asistencia', icon: Users },
              { id: 'planificador', label: 'Planificar Sesión', icon: Sparkles },
              { id: 'miercoles', label: 'Recordatorios WhatsApp', icon: MessageSquare }
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfeTab(t.id)}
                  style={profeTab === t.id ? { backgroundColor: themeColors.azul, color: themeColors.amarillo } : undefined}
                  className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer ${
                    profeTab === t.id ? 'shadow-md' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {t.label}
                </button>
              );
            })}
          </div>

          {profeTab === 'plantel' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 style={{ color: themeColors.azul }} className="font-black text-base">Plantel y Asistencia</h2>
                <div className="flex flex-wrap gap-2 text-xs">
                  <select
                    value={profeFiltroRama}
                    onChange={(e) => { setProfeFiltroRama(e.target.value); setProfeFiltroCat('Todas'); }}
                    className="border border-slate-300 rounded-xl px-3 py-2 font-bold bg-white"
                  >
                    <option value="Todas">Todas las Ramas</option>
                    <option value="Infantil">Infantil</option>
                    <option value="Juvenil">Juvenil</option>
                  </select>
                  <select
                    value={profeFiltroCat}
                    onChange={(e) => setProfeFiltroCat(e.target.value)}
                    className="border border-slate-300 rounded-xl px-3 py-2 font-bold bg-white"
                  >
                    <option value="Todas">Todas las Categorías</option>
                    {(profeFiltroRama === 'Todas'
                      ? Array.from(new Set([...(categoriasPorRama.Infantil || []), ...(categoriasPorRama.Juvenil || [])]))
                      : categoriasPorRama[profeFiltroRama] || []
                    ).map((cat) => (
                      <option key={cat} value={cat}>Cat. {cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo }} className="uppercase text-[11px]">
                      <th className="py-3 px-5">Jugador</th>
                      <th className="py-3 px-4">Rama</th>
                      <th className="py-3 px-4">Categoría</th>
                      <th className="py-3 px-4">Cuota</th>
                      <th className="py-3 px-5 text-right">Asistencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todosLosJugadores
                      .filter(
                        (j) =>
                          (profeFiltroRama === 'Todas' || j.rama === profeFiltroRama) &&
                          (profeFiltroCat === 'Todas' || j.categoria === profeFiltroCat)
                      )
                      .map((j) => (
                        <tr key={j.id}>
                          <td className="py-3 px-5 font-black text-slate-900">{j.nombre}</td>
                          <td className="py-3 px-4 font-bold">{j.rama}</td>
                          <td style={{ color: themeColors.azul }} className="py-3 px-4 font-black">Cat. {j.categoria}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${j.cuotaAlDia ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'}`}>
                              {j.cuotaAlDia ? 'Al día' : `Impaga (1° ${infoMes.mesNombre})`}
                            </span>
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => toggleAsistenciaJugador(j.familyId, j.id)}
                              style={j.presente ? { backgroundColor: themeColors.azul, color: themeColors.amarillo } : undefined}
                              className={`px-3.5 py-1.5 rounded-xl font-black cursor-pointer ${j.presente ? '' : 'bg-rose-100 text-rose-800'}`}
                            >
                              {j.presente ? 'Presente' : 'Ausente'}
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {profeTab === 'planificador' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleGuardarSesionPlanificada} className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3.5 text-xs">
                <h2 style={{ color: themeColors.azul }} className="font-black text-base">Planificar Sesión</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Rama</label>
                    <select
                      value={planRama}
                      onChange={(e) => {
                        const r = e.target.value;
                        setPlanRama(r);
                        setPlanCat(categoriasPorRama[r]?.[0] || '2015');
                      }}
                      className="w-full border rounded-xl px-3 py-2 font-bold bg-white"
                    >
                      <option value="Infantil">Infantil</option>
                      <option value="Juvenil">Juvenil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Categoría</label>
                    <select value={planCat} onChange={(e) => setPlanCat(e.target.value)} className="w-full border rounded-xl px-3 py-2 font-bold bg-white">
                      {(categoriasPorRama[planRama] || []).map((c) => (<option key={c} value={c}>Cat. {c}</option>))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Objetivo</label>
                  <input type="text" value={planObjetivo} onChange={(e) => setPlanObjetivo(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Calentamiento</label>
                  <textarea rows={2} value={planCalentamiento} onChange={(e) => setPlanCalentamiento(e.target.value)} className="w-full border rounded-xl p-2.5 outline-none" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Parte Principal</label>
                  <textarea rows={2} value={planPrincipal} onChange={(e) => setPlanPrincipal(e.target.value)} className="w-full border rounded-xl p-2.5 outline-none" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vuelta a la Calma</label>
                  <textarea rows={2} value={planVueltaCalma} onChange={(e) => setPlanVueltaCalma(e.target.value)} className="w-full border rounded-xl p-2.5 outline-none" />
                </div>
                <button
                  type="submit"
                  style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                  className="w-full font-black py-3 rounded-2xl text-sm cursor-pointer"
                >
                  Guardar Sesión
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                {(state.sesionesIA || []).map((s) => (
                  <div key={s.id} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h3 className="font-black text-sm text-slate-900">{s.objetivo} ({s.rama} • Cat. {s.categoria})</h3>
                      <span className="text-slate-500 font-bold">{s.fecha}</span>
                    </div>
                    <p><strong>Calentamiento:</strong> {s.calentamiento}</p>
                    <p><strong>Parte principal:</strong> {s.partePrincipal}</p>
                    <p><strong>Vuelta a la calma:</strong> {s.vueltaCalma}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {profeTab === 'miercoles' && (
            <div className="max-w-3xl bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <h2 style={{ color: themeColors.azul }} className="font-black text-base">Recordatorios WhatsApp</h2>
                {torneosState.length > 0 && (
                  <select value={torneoWhatsappId} onChange={(e) => setTorneoWhatsappId(e.target.value)} className="border-2 border-blue-800 rounded-xl px-3 py-2 font-black text-blue-900 bg-white">
                    {torneosState.map((t) => (<option key={t.id} value={t.id}>{t.nombre}</option>))}
                  </select>
                )}
              </div>
              <pre style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }} className="whitespace-pre-wrap font-sans text-blue-50 p-5 rounded-2xl border-2 text-xs leading-relaxed">
                {mensajeWhatsapp || 'Cargá partidos en el Mini-Fixture desde Control Maestro para generar el mensaje.'}
              </pre>
              {mensajeWhatsapp && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(mensajeWhatsapp).catch(() => {});
                    setCopiedWhatsapp(true);
                    setTimeout(() => setCopiedWhatsapp(false), 2500);
                    showToast('Mensaje copiado.');
                  }}
                  style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                  className="font-black px-5 py-3 rounded-2xl text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  {copiedWhatsapp ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedWhatsapp ? 'Copiado' : 'Copiar Recordatorio'}
                </button>
              )}
            </div>
          )}
        </main>
      )}

      {/* VISTA CONTROL MAESTRO */}
      {sesion.role === 'admin' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3.5 rounded-3xl border border-slate-200 shadow-sm">
            <div>
              <h1 style={{ color: themeColors.azul }} className="font-black text-base">Control Maestro</h1>
              <p className="text-xs text-slate-500">Firestore en tiempo real + Google Sheets + Editor de Mini-Fixture.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={state.clubConfig?.sheetUrl || OFFICIAL_SHEET_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                className="px-3.5 py-2.5 rounded-2xl text-xs font-black inline-flex items-center gap-1.5 shadow cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" /> Planilla Google Sheets
              </a>
              <button
                type="button"
                onClick={exportarExcelCSV}
                className="px-3.5 py-2.5 rounded-2xl text-xs font-black bg-amber-300 text-zinc-950 border border-amber-500 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" /> Exportar Excel (.csv)
              </button>
              <button
                type="button"
                onClick={() => setGuardianSoloLectura(!guardianSoloLectura)}
                style={guardianSoloLectura ? undefined : { backgroundColor: themeColors.negro, color: themeColors.amarillo, borderColor: themeColors.negro }}
                className={`px-4 py-2.5 rounded-2xl text-xs font-black inline-flex items-center gap-2 cursor-pointer ${
                  guardianSoloLectura ? 'bg-amber-100 text-amber-900 border-2 border-amber-400' : 'border-2'
                }`}
              >
                {guardianSoloLectura ? <><Lock className="w-4 h-4" /> Guardián: Solo Lectura</> : <><Unlock className="w-4 h-4" /> Guardián: Edición Habilitada</>}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-black uppercase text-slate-400">Jugadores / Impagos</span>
              <p className="text-3xl font-black mt-1">
                {kpis.totalJugadores} <span className="text-base font-black text-rose-600">({kpis.impagosCount} impagos)</span>
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-black uppercase text-slate-400">Total Recaudado</span>
              <p style={{ color: themeColors.azul }} className="text-3xl font-black mt-1">{formatARS(kpis.totalRecaudado)}</p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-black uppercase text-slate-400">Recaudado Infantil</span>
              <p className="text-3xl font-black text-blue-700 mt-1">{formatARS(kpis.totalInfantil)}</p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-black uppercase text-slate-400">Recaudado Juvenil</span>
              <p className="text-3xl font-black text-amber-600 mt-1">{formatARS(kpis.totalJuvenil)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'beneficios', label: 'Jugadores y Beneficios Invisibles', icon: Award },
              { id: 'sheets', label: 'Registro de Pagos (Sheets / Excel)', icon: ClipboardCheck },
              { id: 'fixture', label: 'Editor Mini-Fixture', icon: Calendar },
              { id: 'drive', label: 'Explorador Drive', icon: FolderOpen },
              { id: 'edicionTotal', label: 'Categorías, Cuotas y Club', icon: Edit3 },
              { id: 'resumen', label: 'Resumen Infantil vs Juvenil', icon: BarChart3 },
              { id: 'appscript', label: 'Apps Script / Webhook', icon: Link2 }
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTab(t.id)}
                  style={adminTab === t.id ? { backgroundColor: themeColors.azul, color: themeColors.amarillo } : undefined}
                  className={`px-3.5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    adminTab === t.id ? 'shadow-md' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {t.label}
                </button>
              );
            })}
          </div>

          {adminTab === 'fixture' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
              <form onSubmit={handleCrearTorneo} className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
                <h2 style={{ color: themeColors.azul }} className="font-black text-base border-b pb-2">
                  Nuevo Partido / Torneo en Mini-Fixture
                </h2>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre del Torneo *</label>
                  <input type="text" required value={nuevoTorneoNombre} onChange={(e) => setNuevoTorneoNombre(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Rama</label>
                    <select value={nuevoTorneoRama} onChange={(e) => setNuevoTorneoRama(e.target.value)} className="w-full border rounded-xl px-3 py-2 font-bold bg-white">
                      <option value="Infantil">Infantil</option>
                      <option value="Juvenil">Juvenil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Condición</label>
                    <select value={nuevoTorneoCondicion} onChange={(e) => setNuevoTorneoCondicion(e.target.value)} className="w-full border rounded-xl px-3 py-2 font-bold bg-white">
                      <option value="Local">Local</option>
                      <option value="Visitante">Visitante</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Rival *</label>
                  <input type="text" required value={nuevoTorneoRival} onChange={(e) => setNuevoTorneoRival(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fecha</label>
                    <input type="text" value={nuevoTorneoFecha} onChange={(e) => setNuevoTorneoFecha(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Sede</label>
                    <input type="text" value={nuevoTorneoSede} onChange={(e) => setNuevoTorneoSede(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Indumentaria</label>
                    <input type="text" value={nuevoTorneoIndum} onChange={(e) => setNuevoTorneoIndum(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Profe a Cargo</label>
                    <input type="text" value={nuevoTorneoProfe} onChange={(e) => setNuevoTorneoProfe(e.target.value)} className="w-full border rounded-xl px-3 py-2 outline-none" />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={guardianSoloLectura}
                  style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                  className="w-full font-black py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  + Agregar al Mini-Fixture
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <h2 style={{ color: themeColors.azul }} className="font-black text-base">Editar Partido y Horarios</h2>
                  {torneosState.length > 0 && (
                    <select value={torneoEnEdicion?.id || ''} onChange={(e) => setEditTorneoId(e.target.value)} className="border-2 border-blue-800 rounded-xl px-3 py-1.5 font-black bg-white">
                      {torneosState.map((t) => (<option key={t.id} value={t.id}>{t.nombre}</option>))}
                    </select>
                  )}
                </div>

                {!torneoEnEdicion ? (
                  <p className="text-slate-500 py-8 text-center">Creá un partido a la izquierda para editarlo.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900">{torneoEnEdicion.nombre}</span>
                      <button
                        type="button"
                        disabled={guardianSoloLectura}
                        onClick={() => {
                          setState((prev) => ({
                            ...prev,
                            torneos: (prev.torneos || []).filter((t) => t.id !== torneoEnEdicion.id)
                          }));
                          showToast('Partido eliminado.');
                        }}
                        className="text-rose-600 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Eliminar
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Rival</label>
                        <input type="text" disabled={guardianSoloLectura} value={torneoEnEdicion.rival} onChange={(e) => actualizarCampoTorneo(torneoEnEdicion.id, 'rival', e.target.value)} className="w-full border rounded-xl px-3 py-2" />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Fecha</label>
                        <input type="text" disabled={guardianSoloLectura} value={torneoEnEdicion.fecha} onChange={(e) => actualizarCampoTorneo(torneoEnEdicion.id, 'fecha', e.target.value)} className="w-full border rounded-xl px-3 py-2" />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Sede</label>
                        <input type="text" disabled={guardianSoloLectura} value={torneoEnEdicion.sede} onChange={(e) => actualizarCampoTorneo(torneoEnEdicion.id, 'sede', e.target.value)} className="w-full border rounded-xl px-3 py-2" />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Indumentaria</label>
                        <input type="text" disabled={guardianSoloLectura} value={torneoEnEdicion.indumentaria} onChange={(e) => actualizarCampoTorneo(torneoEnEdicion.id, 'indumentaria', e.target.value)} className="w-full border rounded-xl px-3 py-2" />
                      </div>
                    </div>

                    <div className="pt-2 border-t space-y-2">
                      <p className="font-black text-slate-800">Citaciones y Horarios</p>
                      {(torneoEnEdicion.horarios || []).map((h, idx) => (
                        <div key={idx} className="grid grid-cols-4 gap-2 items-center bg-slate-50 p-2 rounded-xl border">
                          <input
                            type="text"
                            disabled={guardianSoloLectura}
                            value={h.cat}
                            onChange={(e) => {
                              const copia = [...(torneoEnEdicion.horarios || [])];
                              copia[idx] = { ...copia[idx], cat: e.target.value };
                              actualizarCampoTorneo(torneoEnEdicion.id, 'horarios', copia);
                            }}
                            className="border rounded-lg px-2 py-1 bg-white font-bold"
                          />
                          <input
                            type="text"
                            disabled={guardianSoloLectura}
                            value={h.citacion}
                            onChange={(e) => {
                              const copia = [...(torneoEnEdicion.horarios || [])];
                              copia[idx] = { ...copia[idx], citacion: e.target.value };
                              actualizarCampoTorneo(torneoEnEdicion.id, 'horarios', copia);
                            }}
                            className="border rounded-lg px-2 py-1 bg-white"
                          />
                          <input
                            type="text"
                            disabled={guardianSoloLectura}
                            value={h.inicio}
                            onChange={(e) => {
                              const copia = [...(torneoEnEdicion.horarios || [])];
                              copia[idx] = { ...copia[idx], inicio: e.target.value };
                              actualizarCampoTorneo(torneoEnEdicion.id, 'horarios', copia);
                            }}
                            className="border rounded-lg px-2 py-1 bg-white"
                          />
                          <button
                            type="button"
                            disabled={guardianSoloLectura}
                            onClick={() => {
                              const copia = (torneoEnEdicion.horarios || []).filter((_, i) => i !== idx);
                              actualizarCampoTorneo(torneoEnEdicion.id, 'horarios', copia);
                            }}
                            className="text-rose-600 font-bold text-right cursor-pointer"
                          >
                            Quitar
                          </button>
                        </div>
                      ))}

                      <div className="grid grid-cols-4 gap-2 pt-1">
                        <input type="text" placeholder="Categoría" value={nuevoHorarioCat} onChange={(e) => setNuevoHorarioCat(e.target.value)} className="border rounded-lg px-2 py-1.5" />
                        <input type="text" placeholder="Citación" value={nuevoHorarioCitacion} onChange={(e) => setNuevoHorarioCitacion(e.target.value)} className="border rounded-lg px-2 py-1.5" />
                        <input type="text" placeholder="Inicio" value={nuevoHorarioInicio} onChange={(e) => setNuevoHorarioInicio(e.target.value)} className="border rounded-lg px-2 py-1.5" />
                        <button
                          type="button"
                          disabled={guardianSoloLectura || !nuevoHorarioCat.trim()}
                          onClick={() => {
                            const copia = [
                              ...(torneoEnEdicion.horarios || []),
                              { cat: nuevoHorarioCat.trim(), citacion: nuevoHorarioCitacion.trim(), inicio: nuevoHorarioInicio.trim() }
                            ];
                            actualizarCampoTorneo(torneoEnEdicion.id, 'horarios', copia);
                            setNuevoHorarioCat('');
                            setNuevoHorarioCitacion('');
                            setNuevoHorarioInicio('');
                          }}
                          style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                          className="font-black rounded-lg px-2 py-1.5 cursor-pointer disabled:opacity-50"
                        >
                          + Horario
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {adminTab === 'beneficios' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 style={{ color: themeColors.azul }} className="font-black text-base">
                  Jugadores, Categorías y Beneficios Invisibles
                </h2>
                <button
                  type="button"
                  disabled={guardianSoloLectura}
                  onClick={() => {
                    setState((prev) => ({
                      ...prev,
                      families: (prev.families || []).map((f) => ({
                        ...f,
                        jugadores: (f.jugadores || []).map((j) => ({ ...j, cuotaAlDia: false }))
                      }))
                    }));
                    showToast(`Cuotas marcadas como impagas desde el 1° de ${infoMes.mesNombre}.`);
                  }}
                  className="bg-rose-600 text-white font-black text-xs px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Marcar Todas Impagas (1° {infoMes.mesNombre})
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo }} className="uppercase text-[11px]">
                      <th className="py-3 px-4">Jugador</th>
                      <th className="py-3 px-3">Rama</th>
                      <th className="py-3 px-3">Categoría</th>
                      <th className="py-3 px-3">Familia</th>
                      <th className="py-3 px-4">Beneficio Invisible</th>
                      <th className="py-3 px-3">Estado</th>
                      <th className="py-3 px-4 text-right">Cuota Final</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todosLosJugadores.map((jug) => (
                      <tr key={jug.id}>
                        <td className="py-3 px-4 font-black text-slate-900">{jug.nombre}</td>
                        <td className="py-3 px-3 font-bold">{jug.rama}</td>
                        <td style={{ color: themeColors.azul }} className="py-3 px-3 font-black">Cat. {jug.categoria}</td>
                        <td className="py-3 px-3">{jug.apellidoFamilia}</td>
                        <td className="py-3 px-4">
                          <select
                            disabled={guardianSoloLectura}
                            value={jug.beneficioSecreto || 'ninguno'}
                            onChange={(e) => asignarBeneficioSecreto(jug.familyId, e.target.value)}
                            className="border border-slate-300 rounded-lg px-2 py-1 font-bold bg-white"
                          >
                            <option value="ninguno">Estándar</option>
                            <option value="2x1">Invisible 2x1</option>
                            <option value="3x2">Invisible 3x2</option>
                            <option value="beca_parcial">Invisible Beca 50%</option>
                            <option value="beca_total">Invisible Beca 100%</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            disabled={guardianSoloLectura}
                            onClick={() => {
                              setState((prev) => ({
                                ...prev,
                                families: (prev.families || []).map((f) =>
                                  f.id !== jug.familyId
                                    ? f
                                    : {
                                        ...f,
                                        jugadores: (f.jugadores || []).map((x) =>
                                          x.id === jug.id ? { ...x, cuotaAlDia: !x.cuotaAlDia } : x
                                        )
                                      }
                                )
                              }));
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-black cursor-pointer ${
                              jug.cuotaAlDia ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {jug.cuotaAlDia ? 'Al día' : `Impaga (1° ${infoMes.mesNombre})`}
                          </button>
                        </td>
                        <td style={{ color: themeColors.azul }} className="py-3 px-4 text-right font-black">
                          {formatARS(jug.cuotaEstablecida)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'sheets' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Buscar por jugador o categoría..."
                    value={busquedaSheets}
                    onChange={(e) => setBusquedaSheets(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs bg-white outline-none"
                  />
                </div>
                <select value={filtroRamaSheets} onChange={(e) => setFiltroRamaSheets(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-white">
                  <option value="Todas">Todas las Ramas</option>
                  <option value="Infantil">Infantil</option>
                  <option value="Juvenil">Juvenil</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo }} className="uppercase text-[11px]">
                      <th className="py-3 px-4">Jugador</th>
                      <th className="py-3 px-3">Rama / Cat.</th>
                      <th className="py-3 px-3">Fecha</th>
                      <th className="py-3 px-3">Mes</th>
                      <th className="py-3 px-3">Monto</th>
                      <th className="py-3 px-4">Archivo</th>
                      <th className="py-3 px-3">Estado</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(state.comprobantes || [])
                      .filter(
                        (c) =>
                          (filtroRamaSheets === 'Todas' || c.rama === filtroRamaSheets) &&
                          (!busquedaSheets.trim() ||
                            c.apellidoNombre.toLowerCase().includes(busquedaSheets.toLowerCase()) ||
                            String(c.categoria).includes(busquedaSheets.trim()))
                      )
                      .map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-black text-slate-900">{c.apellidoNombre}</td>
                          <td className="py-3 px-3 font-bold">{c.rama} • {c.categoria}</td>
                          <td className="py-3 px-3 font-mono">{c.fechaPago}</td>
                          <td className="py-3 px-3">{c.mesAbona}</td>
                          <td style={{ color: themeColors.azul }} className="py-3 px-3 font-black">{formatARS(c.monto)}</td>
                          <td className="py-3 px-4">
                            <button type="button" onClick={() => setModalDetalle(c)} style={{ color: themeColors.azul }} className="inline-flex items-center gap-1 font-bold underline cursor-pointer">
                              <Eye className="w-3.5 h-3.5" /> {c.archivoNombreRenombrado}
                            </button>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                              c.estado === 'Verificado' ? 'bg-emerald-100 text-emerald-900' : c.estado === 'Observado' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {c.estado}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                            <button type="button" onClick={() => cambiarEstadoComprobante(c.id, 'Verificado')} style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }} className="font-black px-2.5 py-1 rounded-lg text-[11px] cursor-pointer">
                              Verificar
                            </button>
                            <button type="button" onClick={() => cambiarEstadoComprobante(c.id, 'Observado')} className="bg-rose-100 text-rose-800 font-bold px-2.5 py-1 rounded-lg text-[11px] cursor-pointer">
                              Observar
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'drive' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }} className="lg:col-span-5 text-white rounded-3xl p-5 border-2 space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <span style={{ color: themeColors.amarillo }} className="font-black uppercase">Comprobantes_Pagos / {infoMes.anio}</span>
                  <button type="button" onClick={() => setSelectedDriveFolder('Todas')} className="text-[11px] underline text-slate-300 cursor-pointer">Ver todas</button>
                </div>
                {['Infantil', 'Juvenil'].map((rama) => (
                  <div key={rama}>
                    <p className="font-bold text-blue-300 mb-1.5">{rama === 'Infantil' ? 'Infantiles /' : 'Juveniles /'}</p>
                    <div className="grid grid-cols-3 gap-1.5 pl-3">
                      {(categoriasPorRama[rama] || []).map((cat) => {
                        const key = `${rama}-${cat}`;
                        const count = (state.comprobantes || []).filter((c) => c.rama === rama && c.categoria === cat).length;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedDriveFolder(key)}
                            style={selectedDriveFolder === key ? { backgroundColor: themeColors.amarillo, color: themeColors.negro } : undefined}
                            className={`px-2 py-1.5 rounded-xl text-[11px] flex justify-between cursor-pointer ${
                              selectedDriveFolder === key ? 'font-black' : 'bg-zinc-800 text-slate-200'
                            }`}
                          >
                            <span>Cat_{cat}</span>
                            <span>({count})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="lg:col-span-7 bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
                <h3 style={{ color: themeColors.azul }} className="font-black text-sm border-b pb-2.5">
                  {selectedDriveFolder === 'Todas' ? 'Todos los Comprobantes' : selectedDriveFolder.replace('-', ' / Categoria_')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(state.comprobantes || [])
                    .filter((c) => (selectedDriveFolder === 'Todas' ? true : `${c.rama}-${c.categoria}` === selectedDriveFolder))
                    .map((c) => (
                      <div key={c.id} onClick={() => setModalDetalle(c)} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer space-y-1.5 text-xs">
                        <p className="font-mono font-bold text-slate-900 break-all">{c.archivoNombreRenombrado}</p>
                        <p className="text-slate-500">{c.apellidoNombre} • {formatARS(c.monto)}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {adminTab === 'edicionTotal' && (
            <div className="space-y-6 text-xs">
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <h2 style={{ color: themeColors.azul }} className="font-black text-base border-b pb-2">Categorías por Rama</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {['Infantil', 'Juvenil'].map((rama) => (
                    <div key={rama} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <p style={{ color: themeColors.azul }} className="font-black text-sm">Fútbol {rama}</p>
                      <div className="flex flex-wrap gap-2">
                        {(categoriasPorRama[rama] || []).map((cat) => (
                          <span key={cat} className="inline-flex items-center gap-1.5 bg-white border border-slate-300 px-3 py-1.5 rounded-xl font-black">
                            Cat. {cat}
                            <button
                              type="button"
                              disabled={guardianSoloLectura}
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  categoriasPorRama: {
                                    ...prev.categoriasPorRama,
                                    [rama]: (prev.categoriasPorRama[rama] || []).filter((c) => c !== cat)
                                  }
                                }))
                              }
                              className="text-rose-600 cursor-pointer disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                  <select disabled={guardianSoloLectura} value={nuevaCatRama} onChange={(e) => setNuevaCatRama(e.target.value)} className="border-2 border-slate-200 rounded-xl px-3 py-2 font-bold bg-white">
                    <option value="Infantil">Infantil</option>
                    <option value="Juvenil">Juvenil</option>
                  </select>
                  <input type="text" disabled={guardianSoloLectura} value={nuevaCatValor} onChange={(e) => setNuevaCatValor(e.target.value.trim())} className="border-2 border-slate-200 rounded-xl px-3 py-2 font-bold" />
                  <button
                    type="button"
                    disabled={guardianSoloLectura || !nuevaCatValor}
                    onClick={() => {
                      setState((prev) => {
                        const actuales = prev.categoriasPorRama[nuevaCatRama] || [];
                        if (actuales.includes(nuevaCatValor)) return prev;
                        return { ...prev, categoriasPorRama: { ...prev.categoriasPorRama, [nuevaCatRama]: [...actuales, nuevaCatValor].sort() } };
                      });
                      setNuevaCatValor('');
                    }}
                    style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                    className="font-black px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    + Agregar Categoría
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                  <h2 style={{ color: themeColors.azul }} className="font-black text-base border-b pb-2">Cuotas Base, Transferencia y Escudo</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Cuota Base Infantil ($)</label>
                      <input type="number" disabled={guardianSoloLectura} value={cuotasBaseState.Infantil} onChange={(e) => setState((prev) => ({ ...prev, cuotasBase: { ...prev.cuotasBase, Infantil: Number(e.target.value) || 0 } }))} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-black" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Cuota Base Juvenil ($)</label>
                      <input type="number" disabled={guardianSoloLectura} value={cuotasBaseState.Juvenil} onChange={(e) => setState((prev) => ({ ...prev, cuotasBase: { ...prev.cuotasBase, Juvenil: Number(e.target.value) || 0 } }))} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-black" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Alias</label>
                      <input type="text" disabled={guardianSoloLectura} value={state.clubConfig?.alias || ''} onChange={(e) => setState((prev) => ({ ...prev, clubConfig: { ...prev.clubConfig, alias: e.target.value } }))} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-mono font-bold" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">CBU / CVU</label>
                      <input type="text" disabled={guardianSoloLectura} value={state.clubConfig?.cbu || ''} onChange={(e) => setState((prev) => ({ ...prev, clubConfig: { ...prev.clubConfig, cbu: e.target.value } }))} className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-mono font-bold" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    {renderEscudoClub('w-14 h-14')}
                    <label
                      style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                      className={`px-3.5 py-2 rounded-xl font-black cursor-pointer inline-flex items-center gap-1.5 ${guardianSoloLectura ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      <Upload className="w-4 h-4" /> Subir Escudo
                      <input
                        type="file"
                        accept="image/*"
                        disabled={guardianSoloLectura}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setState((prev) => ({
                              ...prev,
                              clubConfig: { ...prev.clubConfig, escudoDataUrl: String(ev.target?.result || '') }
                            }));
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                  <h2 style={{ color: themeColors.azul }} className="font-black text-base border-b pb-2">Comunicados</h2>
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {comunicadosState.map((com) => (
                      <div key={com.id} className="p-3 bg-slate-50 border rounded-2xl flex items-start justify-between gap-2">
                        <div>
                          <p className="font-black text-slate-900">{com.titulo}</p>
                          <p className="text-slate-600">{com.texto}</p>
                        </div>
                        <button
                          type="button"
                          disabled={guardianSoloLectura}
                          onClick={() => setState((prev) => ({ ...prev, comunicados: (prev.comunicados || []).filter((x) => x.id !== com.id) }))}
                          className="text-rose-600 font-bold cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t flex flex-col sm:flex-row gap-2">
                    <input type="text" disabled={guardianSoloLectura} placeholder="Título" value={nuevoComunicadoTitulo} onChange={(e) => setNuevoComunicadoTitulo(e.target.value)} className="border rounded-xl px-3 py-2 flex-1" />
                    <input type="text" disabled={guardianSoloLectura} placeholder="Texto" value={nuevoComunicadoTexto} onChange={(e) => setNuevoComunicadoTexto(e.target.value)} className="border rounded-xl px-3 py-2 flex-1" />
                    <button
                      type="button"
                      disabled={guardianSoloLectura || !nuevoComunicadoTitulo.trim()}
                      onClick={() => {
                        setState((prev) => ({
                          ...prev,
                          comunicados: [{ id: `com-${Date.now()}`, titulo: nuevoComunicadoTitulo.trim(), texto: nuevoComunicadoTexto.trim(), borde: 'azul' }, ...(prev.comunicados || [])]
                        }));
                        setNuevoComunicadoTitulo('');
                        setNuevoComunicadoTexto('');
                      }}
                      style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                      className="font-black px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      + Publicar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {adminTab === 'resumen' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {['Infantil', 'Juvenil'].map((rama) => (
                <div key={rama} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div style={{ backgroundColor: themeColors.negro }} className="px-5 py-4 text-white">
                    <h3 style={{ color: themeColors.amarillo }} className="font-black text-base">Fútbol {rama}</h3>
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-4">Categoría</th>
                        <th className="py-2.5 px-3">Pagos</th>
                        <th className="py-2.5 px-4 text-right">Recaudado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(categoriasPorRama[rama] || []).map((cat) => {
                        const items = (state.comprobantes || []).filter((c) => c.rama === rama && c.categoria === cat && c.estado !== 'Observado');
                        const monto = items.reduce((s, x) => s + Number(x.monto || 0), 0);
                        return (
                          <tr key={cat}>
                            <td className="py-2.5 px-4 font-black">Categoría {cat}</td>
                            <td className="py-2.5 px-3">{items.length}</td>
                            <td style={{ color: themeColors.azul }} className="py-2.5 px-4 text-right font-black">{formatARS(monto)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {adminTab === 'appscript' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <h3 style={{ color: themeColors.azul }} className="font-black text-base">Conexión Drive y Google Sheets</h3>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">URL Web App Apps Script (doPost)</label>
                  <input
                    type="url"
                    value={state.clubConfig?.webhookUrl || ''}
                    onChange={(e) => setState((prev) => ({ ...prev, clubConfig: { ...prev.clubConfig, webhookUrl: e.target.value } }))}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Enlace Google Sheets</label>
                  <input
                    type="url"
                    value={state.clubConfig?.sheetUrl || OFFICIAL_SHEET_URL}
                    onChange={(e) => setState((prev) => ({ ...prev, clubConfig: { ...prev.clubConfig, sheetUrl: e.target.value } }))}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2.5 font-mono"
                  />
                </div>
              </div>
              <div style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }} className="lg:col-span-7 text-white rounded-3xl p-6 border-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 style={{ color: themeColors.amarillo }} className="font-black">Código Google Apps Script</h3>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(GOOGLE_APPS_SCRIPT_CODE).catch(() => {});
                      setCopiedScript(true);
                      setTimeout(() => setCopiedScript(false), 2500);
                    }}
                    style={{ backgroundColor: themeColors.amarillo, color: themeColors.negro }}
                    className="font-black px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedScript ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <pre className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 font-mono text-[11px] text-blue-200 overflow-x-auto max-h-72">
                  {GOOGLE_APPS_SCRIPT_CODE}
                </pre>
              </div>
            </div>
          )}
        </main>
      )}

      {modalDetalle && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div style={{ borderColor: themeColors.azul }} className="bg-white rounded-3xl max-w-lg w-full overflow-hidden border-2 shadow-2xl text-xs">
            <div style={{ backgroundColor: themeColors.negro }} className="text-white px-5 py-3.5 flex items-center justify-between">
              <span style={{ color: themeColors.amarillo }} className="font-black text-sm">{modalDetalle.apellidoNombre}</span>
              <button type="button" onClick={() => setModalDetalle(null)} className="text-blue-200 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 bg-slate-50 rounded-xl border font-mono text-[11px] break-all">{modalDetalle.rutaDrive}</div>
              <p><strong>Rama y Categoría:</strong> {modalDetalle.rama} • Cat. {modalDetalle.categoria}</p>
              <p><strong>Mes y Monto:</strong> {modalDetalle.mesAbona} • {formatARS(modalDetalle.monto)}</p>
              <button type="button" onClick={() => setModalDetalle(null)} style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }} className="w-full font-black py-2.5 rounded-xl cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ASISTENTES IA */}
      <div className="fixed bottom-5 left-5 z-40">
        {asistenteAbierto ? (
          <div style={{ borderColor: themeColors.negro }} className="w-80 sm:w-96 bg-white rounded-3xl shadow-2xl border-2 overflow-hidden flex flex-col">
            <div style={{ backgroundColor: themeColors.negro, borderColor: themeColors.amarillo }} className="text-white px-4 py-3 flex items-center justify-between border-b-2">
              <div className="flex items-center gap-2">
                <div style={{ backgroundColor: themeColors.amarillo, color: themeColors.negro }} className="w-8 h-8 rounded-xl flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <p style={{ color: themeColors.amarillo }} className="font-black text-xs">
                  {sesion.role === 'familia'
                    ? 'Chatbot Familias'
                    : sesion.role === 'profe'
                    ? 'Asistente Metodológico IA'
                    : `Asistente Ejecutivo Pro (${execAiConfig.version})`}
                </p>
              </div>
              <button type="button" onClick={() => setAsistenteAbierto(false)} className="text-blue-200 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 space-y-2.5 max-h-72 overflow-y-auto bg-slate-50 text-xs">
              {(sesion.role === 'familia' ? chatFamilias : sesion.role === 'profe' ? chatProfesIA : chatEjecutivo).map((m) => (
                <div
                  key={m.id}
                  style={m.emisor === 'bot' ? undefined : { backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                  className={`p-3 rounded-2xl leading-relaxed space-y-2 whitespace-pre-line ${
                    m.emisor === 'bot' ? 'bg-white border border-slate-200 text-slate-800 mr-4' : 'ml-6 font-semibold'
                  }`}
                >
                  <p>{m.texto}</p>
                  {m.sugerenciaSesion && (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 text-[11px] space-y-1 text-slate-800">
                      <p><strong>Calentamiento:</strong> {m.sugerenciaSesion.calentamiento}</p>
                      <p><strong>Parte Principal:</strong> {m.sugerenciaSesion.partePrincipal}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setPlanRama(m.sugerenciaSesion.rama);
                          setPlanCat(m.sugerenciaSesion.categoria);
                          setPlanObjetivo(m.sugerenciaSesion.objetivo);
                          setPlanCalentamiento(m.sugerenciaSesion.calentamiento);
                          setPlanPrincipal(m.sugerenciaSesion.partePrincipal);
                          setPlanVueltaCalma(m.sugerenciaSesion.vueltaCalma);
                          setProfeTab('planificador');
                        }}
                        style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }}
                        className="mt-1 w-full font-black py-1.5 rounded-lg cursor-pointer"
                      >
                        Cargar en Planificador
                      </button>
                    </div>
                  )}
                  {Array.isArray(m.accionesPendientes) && m.accionesPendientes.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {m.accionesPendientes.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => ejecutarAccionAutorizada(acc.id)}
                          style={{ backgroundColor: themeColors.amarillo, color: themeColors.negro }}
                          className="w-full font-black py-1.5 px-3 rounded-xl text-[11px] cursor-pointer text-left"
                        >
                          {acc.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {buscandoWebIA && <p className="text-[11px] text-slate-500 font-bold">Consultando datos del club y web...</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviarMensajeAsistente(asistenteInput);
              }}
              className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
            >
              <input
                type="text"
                value={asistenteInput}
                onChange={(e) => setAsistenteInput(e.target.value)}
                className="flex-1 text-xs border border-slate-300 rounded-xl px-3 py-2 outline-none focus:border-blue-800"
              />
              <button type="submit" style={{ backgroundColor: themeColors.azul, color: themeColors.amarillo }} className="p-2 rounded-xl cursor-pointer">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAsistenteAbierto(true)}
            style={{ backgroundColor: themeColors.negro, color: themeColors.amarillo, borderColor: themeColors.amarillo }}
            className="border-2 shadow-2xl px-4 py-3 rounded-full text-xs font-black flex items-center gap-2 cursor-pointer"
          >
            <Bot className="w-5 h-5" />
            {sesion.role === 'familia'
              ? 'Chatbot Familias'
              : sesion.role === 'profe'
              ? 'Asistente Metodológico IA'
              : 'Asistente Ejecutivo Pro'}
          </button>
        )}
      </div>
    </div>
  );
}
