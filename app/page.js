"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { supabase } from "@/lib/supabase";

function Icon({ name, className = "h-5 w-5" }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2m3 0-1 14H6L5 6" /><path d="M10 11v5m4-5v5" /></>,
    upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5m5-5v12" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    plus: <><path d="M12 5v14m-7-7h14" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z" /><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export default function Home() {
  const [imagenes, setImagenes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [url, setUrl] = useState("");
  const [archivo, setArchivo] = useState(null);
  const [vistaPreviaArchivo, setVistaPreviaArchivo] = useState("");
  const [editando, setEditando] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);

  useEffect(() => {
    cargarImagenes();
  }, []);

  useEffect(() => {
    if (!archivo) return;

    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") {
        setVistaPreviaArchivo(lector.result);
      }
    };
    lector.readAsDataURL(archivo);
    return () => lector.abort();
  }, [archivo]);

  useEffect(() => {
    if (!modalAbierto) return;

    function manejarTecla(event) {
      if (event.key === "Escape" && !guardando) {
        setModalAbierto(false);
      }
    }

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", manejarTecla);

    return () => {
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener("keydown", manejarTecla);
    };
  }, [modalAbierto, guardando]);

  async function cargarImagenes() {
    setCargando(true);

    const { data, error } = await supabase
      .from("imagenes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      alert("Error al cargar imágenes: " + error.message);
    } else {
      setImagenes(data || []);
    }

    setCargando(false);
  }

  async function guardarImagen(e) {
    e.preventDefault();

    if (!titulo.trim()) {
      alert("Escribe un título");
      return;
    }

    if (!archivo && !url.trim() && editando === null) {
      alert("Selecciona una imagen o escribe una URL");
      return;
    }

    setGuardando(true);

    try {
      let urlImagen = url.trim();

      if (archivo) {
        const nombreArchivo =
          `${Date.now()}-${archivo.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

        const { error: errorSubida } = await supabase.storage
          .from("imagenes")
          .upload(nombreArchivo, archivo, {
            contentType: archivo.type,
            upsert: false,
          });

        if (errorSubida) {
          throw errorSubida;
        }

        const { data: publicData } = supabase.storage
          .from("imagenes")
          .getPublicUrl(nombreArchivo);

        urlImagen = publicData.publicUrl;
      }

      const datos = {
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        url: urlImagen,
      };

      if (editando !== null) {
        const { data, error } = await supabase
          .from("imagenes")
          .update(datos)
          .eq("id", editando)
          .select()
          .single();

        if (error) {
          throw error;
        }

        setImagenes((actuales) =>
          actuales.map((img) => img.id === editando ? data : img)
        );

        alert("Imagen actualizada correctamente");
      } else {
        const { data, error } = await supabase
          .from("imagenes")
          .insert([datos])
          .select()
          .single();

        if (error) {
          throw error;
        }

        setImagenes((actuales) => [data, ...actuales]);
        alert("Imagen agregada correctamente");
      }

      limpiarFormulario();
      setModalAbierto(false);
    } catch (error) {
      alert("Error: " + error.message);
    } finally {
      setGuardando(false);
    }
  }

  function editarImagen(img) {
    setEditando(img.id);
    setTitulo(img.titulo);
    setDescripcion(img.descripcion || "");
    setUrl(img.url);
    setArchivo(null);
    setVistaPreviaArchivo("");
    setModalAbierto(true);
  }

  async function eliminarImagen(id) {
    if (!confirm("¿Seguro que deseas eliminar esta imagen?")) {
      return;
    }

    const { error } = await supabase
      .from("imagenes")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Error al eliminar: " + error.message);
    } else {
      setImagenes((actuales) => actuales.filter((img) => img.id !== id));
      alert("Imagen eliminada correctamente");
    }
  }

  function limpiarFormulario() {
    setEditando(null);
    setTitulo("");
    setDescripcion("");
    setUrl("");
    setArchivo(null);
    setVistaPreviaArchivo("");

    const inputArchivo = document.getElementById("archivoImagen");
    if (inputArchivo) inputArchivo.value = "";
  }

  function abrirNuevaImagen() {
    limpiarFormulario();
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;
    setModalAbierto(false);
    limpiarFormulario();
  }

  const filtradas = imagenes.filter((img) =>
    img.titulo.toLowerCase().includes(busqueda.toLowerCase())
  );
  const vistaPrevia = archivo ? vistaPreviaArchivo : url.trim();

  return (
    <main className="gallery-shell min-h-screen overflow-x-clip px-5 pb-12 text-slate-100 sm:px-6">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="ambient ambient-three" />

      <div className="relative z-10 mx-auto max-w-7xl">
        <header className="floating-nav sticky top-4 z-20 mt-4 flex items-center justify-between gap-4 rounded-2xl px-4 py-3 sm:px-5">
          <a href="#" className="flex items-center gap-3" aria-label="Inicio de Nébula Archive">
            <span className="brand-mark"><Icon name="spark" className="h-6 w-6" /></span>
            <span className="text-sm font-bold tracking-[0.12em] text-white">NÉBULA<span className="ml-1 font-medium text-cyan-300">/ ARCHIVE</span></span>
          </a>

          <div className="hidden items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-3 py-2 text-xs font-medium text-emerald-200 sm:flex">
            <span className="status-pulse h-2 w-2 rounded-full bg-emerald-400" />
            Sistema Activo
          </div>

          <button type="button" onClick={abrirNuevaImagen} className="capture-button rounded-xl px-4 py-2.5 text-xs font-semibold text-white sm:text-sm">
            + Nueva imagen
          </button>
        </header>

        <section className="flex flex-col justify-between gap-6 pb-7 pt-10 sm:flex-row sm:items-end sm:pt-12">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#00D2FF]" />
              Espacio de trabajo
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">Nébula Archive</h1>
            <p className="mt-2 text-sm text-slate-400">Gestiona y explora todos tus activos visuales desde un solo lugar.</p>
          </div>

          <div className="flex w-fit items-center gap-3 rounded-xl border border-white/[0.08] bg-[#0b192c]/65 px-4 py-3 backdrop-blur-md">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-400/[0.08] text-cyan-300">
              <Icon name="image" className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block text-lg font-semibold leading-none text-white">{imagenes.length}</span>
              <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-slate-500">Activos visuales</span>
            </span>
          </div>
        </section>

        <section aria-labelledby="gallery-heading">
          <div className="mb-5 flex flex-col gap-4 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 id="gallery-heading" className="text-lg font-semibold tracking-tight text-white">Galería</h2>
              <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.07] px-2.5 py-1 text-xs font-medium tabular-nums text-cyan-200">
                {imagenes.length}
              </span>
            </div>
            <label className="search-field flex w-full items-center gap-3 rounded-xl px-3.5 sm:max-w-[340px]">
              <Icon name="search" className="h-[17px] w-[17px] shrink-0 text-cyan-300" />
              <input
                type="search"
                className="w-full bg-transparent py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Buscar por título..."
                aria-label="Buscar imágenes por título"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
              {busqueda && (
                <button type="button" aria-label="Limpiar búsqueda" onClick={() => setBusqueda("")} className="text-slate-500 transition hover:text-white">
                  <Icon name="close" className="h-4 w-4" />
                </button>
              )}
            </label>
          </div>

          {cargando ? (
            <div className="flex min-h-52 items-center justify-center gap-3 text-sm text-slate-400">
              <span className="loading-spinner" />
              Sincronizando tu archivo...
            </div>
          ) : filtradas.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filtradas.map((img, index) => (
                <article key={img.id} className="gallery-card group overflow-hidden rounded-2xl">
                  <div className="relative aspect-video overflow-hidden bg-[#0b192c]">
                    <Image
                      src={img.url}
                      alt={img.titulo}
                      fill
                      unoptimized
                      loading={index === 0 ? "eager" : "lazy"}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07111e]/55 via-transparent to-transparent opacity-70" />
                  </div>
                  <div className="flex min-h-[102px] items-start justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-medium text-white" title={img.titulo}>{img.titulo}</h3>
                      <p className="description-clamp mt-1.5 text-xs leading-[1.35rem] text-slate-400">{img.descripcion || "Sin descripción"}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" onClick={() => editarImagen(img)} className="card-icon-action edit-action" aria-label={`Editar ${img.titulo}`} title="Editar">
                        <Icon name="edit" className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => eliminarImagen(img.id)} className="card-icon-action delete-action" aria-label={`Eliminar ${img.titulo}`} title="Eliminar">
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state flex min-h-64 flex-col items-center justify-center rounded-3xl px-6 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-300/10 bg-cyan-300/[0.06] text-cyan-300/70">
                <Icon name={busqueda ? "search" : "image"} className="h-6 w-6" />
              </span>
              <h3 className="text-base font-medium text-slate-200">{busqueda ? "No encontramos coincidencias" : "Tu galería está esperando"}</h3>
              <p className="mt-1.5 max-w-xs text-sm text-slate-500">
                {busqueda ? "Prueba con otro título para encontrar una imagen." : "Añade tu primera imagen y empieza a organizar tu colección."}
              </p>
            </div>
          )}
        </section>

        <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-[10px] uppercase tracking-[0.15em] text-slate-600 sm:flex-row">
          <span>Nébula Archive <span className="text-cyan-300/60">·</span> Colección personal</span>
          <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" /> Sincronización activa</span>
        </footer>
      </div>

      {modalAbierto && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) cerrarModal();
          }}
        >
          <section className="modal-dialog glass-panel w-full max-w-3xl overflow-hidden rounded-3xl" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4 sm:px-7">
              <div>
                <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
                  <span className="h-px w-5 bg-cyan-400/70" />
                  {editando !== null ? "Editar activo" : "Añadir al archivo"}
                </div>
                <h2 id="modal-heading" className="text-xl font-semibold tracking-tight text-white">
                  {editando !== null ? "Editar imagen" : "Nueva imagen"}
                </h2>
              </div>
              <button type="button" onClick={cerrarModal} className="icon-button" aria-label="Cerrar ventana" disabled={guardando}>
                <Icon name="close" />
              </button>
            </div>

            <div className="modal-scroll p-5 sm:p-7">
              <form onSubmit={guardarImagen} className="grid gap-5 md:grid-cols-[1fr_0.82fr]">
                <div className="grid content-start gap-4">
                  <label className="field-label" htmlFor="tituloImagen">Título</label>
                  <input
                    id="tituloImagen"
                    autoFocus
                    className="dark-field -mt-2"
                    placeholder="Ej. Luz sobre el horizonte"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                  />

                  <label className="field-label" htmlFor="descripcionImagen">Descripción <span className="text-slate-600">(opcional)</span></label>
                  <textarea
                    id="descripcionImagen"
                    className="dark-field -mt-2 min-h-[100px] resize-y"
                    placeholder="Añade detalles sobre esta imagen..."
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                  />

                  <label className="field-label" htmlFor="urlImagen">URL de imagen <span className="text-slate-600">(opcional si subes un archivo)</span></label>
                  <input
                    id="urlImagen"
                    type="url"
                    className="dark-field -mt-2"
                    placeholder="https://..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <label className="field-label" htmlFor="archivoImagen">Archivo de imagen</label>
                  <label htmlFor="archivoImagen" className="upload-zone group relative flex min-h-40 flex-1 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-sky-300/20 bg-[#071321]/60 p-4 text-center transition hover:border-cyan-300/50">
                    {vistaPrevia ? (
                      <>
                        <Image src={vistaPrevia} alt="Vista previa de la imagen" fill unoptimized sizes="(max-width: 768px) 100vw, 40vw" className="object-cover opacity-65 transition group-hover:opacity-45" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#050b14] via-[#050b14]/30 to-transparent" />
                        <div className="relative z-10 mt-auto flex items-center gap-2 rounded-full border border-white/10 bg-[#071321]/80 px-3 py-2 text-xs text-white backdrop-blur-md">
                          <Icon name="upload" className="h-4 w-4 text-cyan-300" />
                          Cambiar imagen
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.08] text-cyan-300 transition group-hover:scale-105 group-hover:bg-cyan-300/15">
                          <Icon name="upload" className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-medium text-slate-200">Selecciona una imagen</span>
                        <span className="mt-1 text-xs text-slate-500">PNG, JPG, WEBP · desde tu dispositivo</span>
                      </>
                    )}
                    <input
                      id="archivoImagen"
                      type="file"
                      className="sr-only"
                      accept="image/*"
                      onChange={(e) => {
                        setVistaPreviaArchivo("");
                        setArchivo(e.target.files?.[0] || null);
                      }}
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button type="submit" disabled={guardando} className="submit-button flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                      {guardando ? (
                        <>
                          <span className="loading-spinner" />
                          Subiendo y guardando...
                        </>
                      ) : (
                        <>
                          <Icon name={editando !== null ? "spark" : "plus"} className="h-[17px] w-[17px]" />
                          {editando !== null ? "Guardar cambios" : "Guardar imagen"}
                        </>
                      )}
                    </button>
                    <button type="button" onClick={cerrarModal} disabled={guardando} className="secondary-button rounded-xl px-4 py-3 text-sm font-medium text-slate-300 disabled:opacity-50">Cancelar</button>
                  </div>
                </div>
              </form>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
