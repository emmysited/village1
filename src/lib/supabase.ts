import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://lzkuexmmynchdxjccsow.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_9APrZRCQ7UNjQ2TJc04t7w_vtM4bCs6';
export const TELEGRAM_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/upload-to-telegram`;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error('Your login session expired. Please log in again.');
  }
  return data.session.access_token;
}

export async function uploadTelegramFile(file: File): Promise<string> {
  const token = await getAccessToken();
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(TELEGRAM_FUNCTION_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: formData,
  });

  if (!response.ok) {
    let message = `Upload failed (${response.status}).`;
    try {
      const errData = await response.json();
      if (errData?.error || errData?.message) {
        message = errData.error || errData.message;
      }
    } catch {
      const text = await response.text().catch(() => '');
      if (text) message = text;
    }
    throw new Error(message);
  }

  const result = (await response.json()) as { file_id?: string };
  if (!result?.file_id) {
    throw new Error('Upload succeeded but no file ID was returned.');
  }

  return result.file_id;
}

export async function fetchTelegramFileBlobUrl(fileId: string): Promise<string> {
  const token = await getAccessToken();
  const url = `${TELEGRAM_FUNCTION_URL}?file_id=${encodeURIComponent(fileId)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
    },
  });

  if (!response.ok) {
    throw new Error(`Could not load file (${response.status}).`);
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
