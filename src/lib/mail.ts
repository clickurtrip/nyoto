import nodemailer from 'nodemailer';
import { getBool, getNumber, getSetting } from './settings';

export const mailConfigured = () => !!(getSetting('mail.host') && getSetting('mail.user') && getSetting('mail.password'));

/** Sends one email through the mail server saved in Admin > Settings. Throws a plain-language Error on failure. */
export async function sendMail(o: { to: string; subject: string; text: string }): Promise<void> {
  if (!mailConfigured()) throw new Error('The mail server is not saved yet. Add it under Admin, Settings, Email.');
  const port = getNumber('mail.port') || 465;
  const t = nodemailer.createTransport({
    host: getSetting('mail.host'), port, secure: getBool('mail.secure'),
    auth: { user: getSetting('mail.user'), pass: getSetting('mail.password') },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000,
  });
  const from = getSetting('mail.from') || getSetting('mail.user');
  try {
    await t.sendMail({ from, to: o.to, subject: o.subject, text: o.text });
  } catch (e) {
    const err = e as Error & { code?: string; responseCode?: number };
    if (err.code === 'EAUTH' || err.responseCode === 535) throw new Error('The mail server did not accept the login or password.');
    if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' || err.code === 'ENOTFOUND' || err.code === 'ESOCKET') throw new Error('Could not reach the mail server. Check the server name, the port and the SSL switch.');
    throw new Error(`The mail could not be sent: ${err.message}`);
  } finally {
    t.close();
  }
}
