// La suite de interfaz registra la solicitud sin enviar mensajes a direcciones externas.
export async function send(service, template, data) {
  if (!service || !template || !data.to_email) throw new Error('Comprobante de correo incompleto.');
  return { status:200 };
}
