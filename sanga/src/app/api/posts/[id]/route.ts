import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { unlink } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

/**
 * PATCH: Update a post's title and description
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const postId = parseInt(id, 10);

    // 1. Authenticate user
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    // 2. Parse request body
    const { title, description } = await request.json();

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }

    // 3. Verify post ownership
    const posts = await query(
      'SELECT id, user_id FROM posts WHERE id = ?',
      [postId]
    );

    if (!posts || posts.length === 0) {
      return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    }

    const post = posts[0];
    if (post.user_id !== user.userId) {
      return NextResponse.json(
        { error: 'Forbidden. You can only edit your own posts.' },
        { status: 403 }
      );
    }

    // 4. Update the post
    await query(
      'UPDATE posts SET title = ?, description = ? WHERE id = ?',
      [title, description || '', postId]
    );

    // 5. Fetch updated post with username
    const updatedPosts = await query(
      `SELECT p.id, p.title, p.description, p.media_url as mediaUrl, p.media_type as mediaType, p.created_at as createdAt, u.username 
       FROM posts p 
       JOIN users u ON p.user_id = u.id 
       WHERE p.id = ?`,
      [postId]
    );

    return NextResponse.json(
      { message: 'Post updated successfully!', post: updatedPosts[0] },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error updating post:', error);
    return NextResponse.json(
      { error: 'An error occurred while updating the post.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Delete a post and remove its file from the filesystem
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const postId = parseInt(id, 10);

    // 1. Authenticate user
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    // 2. Verify post ownership and get media URL
    const posts = await query(
      'SELECT id, media_url, user_id FROM posts WHERE id = ?',
      [postId]
    );

    if (!posts || posts.length === 0) {
      return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    }

    const post = posts[0];
    if (post.user_id !== user.userId) {
      return NextResponse.json(
        { error: 'Forbidden. You can only delete your own posts.' },
        { status: 403 }
      );
    }

    // 3. Delete file from filesystem
    const relativePath = post.media_url; // e.g. /uploads/filename.ext
    const filePath = path.join(process.cwd(), 'public', relativePath);

    try {
      if (existsSync(filePath)) {
        await unlink(filePath);
      }
    } catch (err) {
      console.error('Error deleting file from disk:', err);
      // Continue deleting from DB even if file deletion fails
    }

    // 4. Delete record from database
    await query('DELETE FROM posts WHERE id = ?', [postId]);

    return NextResponse.json(
      { message: 'Post deleted successfully!' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error deleting post:', error);
    return NextResponse.json(
      { error: 'An error occurred while deleting the post.' },
      { status: 500 }
    );
  }
}
