import { NextResponse } from 'next/server';
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''; // Si tienes un service role key es mejor, pero usaremos el anon key para simplificar

// Configurar web-push
webpush.setVapidDetails(
  'mailto:tu-email@ejemplo.com',
  vapidPublicKey,
  vapidPrivateKey
);

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function POST(req: Request) {
  try {
    const { title, body } = await req.json();

    // Obtener todas las suscripciones de la base de datos
    const { data: subscriptions, error } = await supabase
      .from('push_subscriptions')
      .select('*');

    if (error) {
      console.error('Error fetching subscriptions:', error);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ message: 'No subscriptions found' }, { status: 200 });
    }

    // Enviar la notificación a todos los dispositivos suscritos
    const notifications = subscriptions.map((sub) => {
      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      };

      const payload = JSON.stringify({
        title: title || 'Alerta Crítica',
        body: body || 'Nueva misión urgente inyectada en el clúster.',
      });

      return webpush.sendNotification(pushSubscription, payload).catch((err) => {
        console.error('Error enviando notificación a endpoint:', sub.endpoint, err);
        // Opcional: Eliminar la suscripción si falló porque ya no es válida (código 410)
        if (err.statusCode === 410) {
          supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint).then();
        }
      });
    });

    await Promise.all(notifications);

    return NextResponse.json({ success: true, sentCount: subscriptions.length });
  } catch (error) {
    console.error('Error in push API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
