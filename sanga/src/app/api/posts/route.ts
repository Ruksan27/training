import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export const runtime = 'nodejs';

/**
 * GET: Fetch all posts (images and videos) with uploader's username
 */
export async function GET() {
  try {
    const posts = await query(
      `SELECT p.id, p.title, p.description, p.media_url as mediaUrl, p.media_type as mediaType, p.created_at as createdAt, u.username 
       FROM posts p 
       JOIN users u ON p.user_id = u.id 
       ORDER BY p.created_at DESC`
    );
    return NextResponse.json({ posts }, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching posts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch posts from the database.' },
      { status: 500 }
    );
  }
}

/**
 * POST: Upload a new post (image or video)
 */
export async function POST(request: Request) {
  try {
    // 1. Authenticate user
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in to publish posts.' },
        { status: 401 }
      );
    }

    // 2. Parse form data
    const formData = await request.formData();
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const mediaFile = formData.get('media') as File;

    // 3. Validation
    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }
    if (!mediaFile || mediaFile.size === 0) {
      return NextResponse.json({ error: 'Media file (photo or video) is required.' }, { status: 400 });
    }

    // Determine media type
    let mediaType = '';
    if (mediaFile.type.startsWith('image/')) {
      mediaType = 'image';
    } else if (mediaFile.type.startsWith('video/')) {
      mediaType = 'video';
    } else {
      return NextResponse.json(
        { error: 'Invalid file type. Only photos (images) and videos are allowed.' },
        { status: 400 }
      );
    }

    // 4. Save file to public/uploads/
    const bytes = await mediaFile.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    
    // Ensure the uploads directory exists
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    // Generate a unique file name
    const cleanFileName = mediaFile.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const uniqueFileName = `${Date.now()}-${cleanFileName}`;
    const filePath = path.join(uploadDir, uniqueFileName);

    // Write file to disk
    await writeFile(filePath, buffer);
    const mediaUrl = `/uploads/${uniqueFileName}`;

    // 5. Insert into database
    const result = await query(
      'INSERT INTO posts (title, description, media_url, media_type, user_id) VALUES (?, ?, ?, ?, ?)',
      [title, description || '', mediaUrl, mediaType, user.userId]
    );

    const postId = result.insertId;

    return NextResponse.json(
      {
        message: 'Post published successfully!',
        post: {
          id: postId,
          title,
          description,
          mediaUrl,
          mediaType,
          username: user.username,
          createdAt: new Date(),
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Post upload error:', error);
    return NextResponse.json(
      { error: 'An error occurred while publishing the post.' },
      { status: 500 }
    );
  }
}
