/**
 * Cloudflare Worker Proxy Seguro (Opcional — Recomendado para Producción)
 * Oculta al 100 % la URL de Google Apps Script en una variable secreta de servidor (env.APPS_SCRIPT_URL),
 * restringe el origen estrictamente a https://www.perusanoapp.com y aplica encabezados de seguridad HTTP.
 *
 * Pasos de despliegue (plan gratuito Cloudflare Workers):
 *  1. Crear un Worker en Cloudflare y pegar este archivo.
 *  2. En Settings -> Variables and Secrets agregar secreto: APPS_SCRIPT_URL = https://script.google.com/macros/s/.../exec
 *  3. Asociar ruta api.perusanoapp.com/submit y actualizar resolveTransport() en assets/security.js a esa ruta.
 */
const ALLOWED_ORIGINS = ['https://www.perusanoapp.com', 'https://perusanoapp.com'];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const isAllowedOrigin = ALLOWED_ORIGINS.includes(origin);

    const corsHeaders = {
      'Access-Control-Allow-Origin': isAllowedOrigin ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'POST' || !isAllowedOrigin) {
      return new Response(JSON.stringify({ ok: false, error: 'Origen o método no autorizado.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' }
      });
    }

    const bodyText = await request.text();
    if (bodyText.length > 52 * 1024 * 1024) {
      return new Response(JSON.stringify({ ok: false, error: 'Carga demasiado grande.' }), {
        status: 413,
        headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' }
      });
    }

    const upstream = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: bodyText
    });

    const data = await upstream.text();
    return new Response(data, {
      status: upstream.ok ? 200 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
};
