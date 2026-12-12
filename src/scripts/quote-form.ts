type State = 'form' | 'success' | 'mailto' | 'error';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[0-9+()\s-]{8,20}$/;

const FIELD_LABELS: Record<string, string> = {
  nombre: 'Nombre',
  empresa: 'Empresa',
  correo: 'Correo',
  telefono: 'Teléfono',
  region: 'Región',
  tipoCaptacion: 'Tipo de captación',
  cantidadPuntos: 'Cantidad de puntos',
  mensaje: 'Mensaje',
};

export function initQuoteForm(panel: HTMLElement) {
  const form = panel.querySelector<HTMLFormElement>('.quote__form')!;
  const summary = form.querySelector<HTMLElement>('.quote__summary')!;
  const live = form.querySelector<HTMLElement>('[data-live]')!;
  const endpoint = form.dataset.endpoint ?? '';
  const email = form.dataset.email ?? '';
  const results = new Map(
    [...panel.querySelectorAll<HTMLElement>('.quote__result')].map((el) => [el.dataset.state as State, el]),
  );
  let attempted = false;

  const value = (name: string) => {
    const field = form.elements.namedItem(name);
    if (field instanceof RadioNodeList) return field.value;
    return (field as HTMLInputElement | null)?.value.trim() ?? '';
  };

  const rules: Record<string, () => boolean> = {
    nombre: () => value('nombre').length >= 2,
    empresa: () => value('empresa').length >= 2,
    correo: () => EMAIL.test(value('correo')),
    telefono: () => value('telefono') === '' || PHONE.test(value('telefono')),
    region: () => value('region') !== '',
    cantidadPuntos: () => {
      const n = Number(value('cantidadPuntos'));
      return Number.isInteger(n) && n >= 1 && n <= 9999;
    },
    tipoCaptacion: () => value('tipoCaptacion') !== '',
  };

  const controlsOf = (name: string) => [...form.querySelectorAll<HTMLInputElement>(`[name="${name}"]`)];
  const errorOf = (name: string) =>
    form.querySelector<HTMLElement>(`#${controlsOf(name)[0]!.getAttribute('aria-describedby')}`)!;

  const check = (name: string) => {
    const ok = rules[name]!();
    const error = errorOf(name);
    error.textContent = ok ? '' : error.dataset.message ?? '';
    for (const control of controlsOf(name)) control.setAttribute('aria-invalid', String(!ok));
    return ok;
  };

  const validate = () => {
    const invalid = Object.keys(rules).filter((name) => !check(name));
    summary.hidden = invalid.length === 0;
    return invalid;
  };

  form.addEventListener('input', (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (attempted && rules[name]) {
      check(name);
      summary.hidden = Object.keys(rules).every((n) => rules[n]!());
    }
  });
  form.addEventListener('focusout', (e) => {
    const target = e.target as HTMLInputElement;
    if (attempted && rules[target.name]) check(target.name);
  });

  const show = (state: State) => {
    form.hidden = state !== 'form';
    for (const [key, el] of results) el.hidden = key !== state;
    const focusTarget = state === 'form' ? null : results.get(state);
    focusTarget?.focus();
  };

  const mailtoHref = () => {
    const lines = Object.keys(FIELD_LABELS)
      .filter((name) => name !== 'mensaje')
      .map((name) => `${FIELD_LABELS[name]}: ${value(name) || '-'}`);
    const body = [...lines, '', value('mensaje')].join('\n');
    const subject = `Cotización Smart Hydro: ${value('empresa') || value('nombre')}`;
    return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const send = async () => {
    const payload = {
      nombre: value('nombre'),
      empresa: value('empresa'),
      correo: value('correo'),
      telefono: value('telefono'),
      region: value('region'),
      tipoCaptacion: value('tipoCaptacion'),
      cantidadPuntos: Number(value('cantidadPuntos')),
      mensaje: value('mensaje'),
      source: location.hostname,
      sentAt: new Date().toISOString(),
    };
    panel.querySelectorAll<HTMLAnchorElement>('[data-mailto]').forEach((a) => (a.href = mailtoHref()));

    if (!endpoint) {
      show('mailto');
      return;
    }

    form.setAttribute('aria-busy', 'true');
    live.textContent = 'Enviando solicitud…';
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      form.reset();
      attempted = false;
      show('success');
    } catch {
      show('error');
    } finally {
      clearTimeout(timeout);
      form.removeAttribute('aria-busy');
      live.textContent = '';
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;
    if (value('website')) {
      show('success');
      return;
    }
    attempted = true;
    const invalid = validate();
    if (invalid.length) {
      live.textContent = `${summary.textContent?.trim() ?? ''} ${invalid.map((n) => FIELD_LABELS[n]).join(', ')}.`;
      controlsOf(invalid[0]!)[0]!.focus();
      return;
    }
    void send();
  });

  panel.querySelectorAll('[data-reset]').forEach((button) =>
    button.addEventListener('click', () => {
      form.reset();
      attempted = false;
      summary.hidden = true;
      for (const name of Object.keys(rules)) {
        errorOf(name).textContent = '';
        controlsOf(name).forEach((c) => c.removeAttribute('aria-invalid'));
      }
      show('form');
      controlsOf('nombre')[0]!.focus();
    }),
  );

  panel.querySelector('[data-retry]')?.addEventListener('click', () => {
    show('form');
    void send();
  });
}
