'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { writeFile, unlink } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import fs from 'fs';

/**
 * Action: Logout the user
 */
export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.set('sanga_session', '', {
    httpOnly: true,
    expires: new Date(0),
    path: '/',
  });
  
  revalidatePath('/');
  redirect('/');
}

/**
 * Action: Create a new post (Upload)
 */
export async function createPostAction(formData: FormData) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error('Unauthorized');
  }

  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const mediaFile = formData.get('media') as File;

  if (!title || !title.trim()) {
    throw new Error('Title is required');
  }
  if (!mediaFile || mediaFile.size === 0) {
    throw new Error('Media file is required');
  }

  let mediaType = '';
  if (mediaFile.type.startsWith('image/')) {
    mediaType = 'image';
  } else if (mediaFile.type.startsWith('video/')) {
    mediaType = 'video';
  } else {
    throw new Error('Invalid file type');
  }

  // Save file to disk
  const bytes = await mediaFile.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const uploadDir = path.join(process.cwd(), 'public', 'uploads');

  if (!existsSync(uploadDir)) {
    await fs.promises.mkdir(uploadDir, { recursive: true });
  }

  const cleanFileName = mediaFile.name.replace(/[^a-zA-Z0-9.]/g, '_');
  const uniqueFileName = `${Date.now()}-${cleanFileName}`;
  const filePath = path.join(uploadDir, uniqueFileName);

  await writeFile(filePath, buffer);
  const mediaUrl = `/uploads/${uniqueFileName}`;

  // Insert into DB
  await query(
    'INSERT INTO posts (title, description, media_url, media_type, user_id) VALUES (?, ?, ?, ?, ?)',
    [title, description || '', mediaUrl, mediaType, user.userId]
  );

  revalidatePath('/');
  redirect('/');
}

/**
 * Action: Update a post (Edit)
 */
export async function updatePostAction(formData: FormData) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error('Unauthorized');
  }

  const postIdStr = formData.get('postId') as string;
  const postId = parseInt(postIdStr, 10);
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;

  if (!title || !title.trim()) {
    throw new Error('Title is required');
  }

  // Verify ownership
  const posts = await query('SELECT user_id FROM posts WHERE id = ?', [postId]);
  if (!posts || posts.length === 0 || posts[0].user_id !== user.userId) {
    throw new Error('Unauthorized or post not found');
  }

  // Update DB
  await query(
    'UPDATE posts SET title = ?, description = ? WHERE id = ?',
    [title, description || '', postId]
  );

  revalidatePath('/');
  redirect('/');
}

/**
 * Action: Delete a post
 */
export async function deletePostAction(formData: FormData) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error('Unauthorized');
  }

  const postIdStr = formData.get('postId') as string;
  const postId = parseInt(postIdStr, 10);

  // Verify ownership and get file URL
  const posts = await query('SELECT user_id, media_url FROM posts WHERE id = ?', [postId]);
  if (!posts || posts.length === 0 || posts[0].user_id !== user.userId) {
    throw new Error('Unauthorized or post not found');
  }

  const post = posts[0];

  // Delete file from disk
  const filePath = path.join(process.cwd(), 'public', post.media_url);
  try {
    if (existsSync(filePath)) {
      await unlink(filePath);
    }
  } catch (err) {
    console.error('Error deleting file from disk:', err);
  }

  // Delete from DB
  await query('DELETE FROM posts WHERE id = ?', [postId]);

  revalidatePath('/');
  redirect('/');
}
