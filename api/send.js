function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body || '{}');
    } catch (e) {
      return res.status(400).json({ success: false, message: 'Invalid JSON body' });
    }
  }
  body = body || {};

  // Honeypot protection
  if (body._honey && String(body._honey).trim() !== '') {
    return res.status(200).json({ success: true });
  }

  const nome = String(body.nome || '').trim();
  const whatsapp = String(body.whatsapp || '').trim();
  const perfil = String(body.perfil || '').trim();
  const idioma = String(body.idioma_do_site || '').trim();
  const pagina = String(body.pagina || '').trim();

  if (!nome || !whatsapp) {
    return res.status(400).json({ success: false, message: 'Campos obrigatórios: nome e whatsapp.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ success: false, message: 'RESEND_API_KEY não configurada.' });
  }

  const from = process.env.RESEND_FROM || 'RAIC Builders <onboarding@resend.dev>';
  const subject = 'Novo agendamento — RAIC Builders (' + (perfil || 'Lead') + ')';

  const html = `
    <div style="font-family: Arial, sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 16px;">Novo agendamento — RAIC Builders</h2>
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
        <tbody>
          <tr>
            <th style="text-align: left; padding: 10px 12px; background: #f9fafb; border-bottom: 1px solid #e5e7eb; width: 160px;">Nome</th>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(nome)}</td>
          </tr>
          <tr>
            <th style="text-align: left; padding: 10px 12px; background: #f9fafb; border-bottom: 1px solid #e5e7eb;">WhatsApp</th>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(whatsapp)}</td>
          </tr>
          <tr>
            <th style="text-align: left; padding: 10px 12px; background: #f9fafb; border-bottom: 1px solid #e5e7eb;">Perfil</th>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(perfil || 'Lead')}</td>
          </tr>
          <tr>
            <th style="text-align: left; padding: 10px 12px; background: #f9fafb; border-bottom: 1px solid #e5e7eb;">Idioma do site</th>
            <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(idioma || '-')}</td>
          </tr>
          <tr>
            <th style="text-align: left; padding: 10px 12px; background: #f9fafb;">Página</th>
            <td style="padding: 10px 12px;">${escapeHtml(pagina || '-')}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `.trim();

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: ['contato@raicbuilders.com'],
        subject,
        html,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: data.message || `Erro ao enviar e-mail (HTTP ${response.status})`,
      });
    }

    return res.status(200).json({ success: true, id: data.id });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err && err.message ? err.message : 'Erro interno ao enviar e-mail.',
    });
  }
}
