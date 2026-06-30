import React from 'react';
import Link from 'next/link';
import { query } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { 
  logoutAction, 
  createPostAction, 
  updatePostAction, 
  deletePostAction 
} from '@/app/actions';
import styles from './page.module.css';

interface Post {
  id: number;
  title: string;
  description: string | null;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  username: string;
  createdAt: string;
}

interface PageProps {
  searchParams: Promise<{ action?: string; id?: string }>;
}

export default async function HomePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const action = params.action;
  const editingId = params.id;

  // 1. Fetch user session directly on the server
  const user = await getSessionUser();

  // 2. Fetch posts directly from MySQL on the server
  const posts = await query<Post[]>(
    `SELECT p.id, p.title, p.description, p.media_url as mediaUrl, p.media_type as mediaType, p.created_at as createdAt, u.username 
     FROM posts p 
     JOIN users u ON p.user_id = u.id 
     ORDER BY p.created_at DESC`
  );

  // 3. Find the post being edited if edit action is active
  const editingPost = editingId 
    ? posts.find(p => p.id === parseInt(editingId, 10)) 
    : null;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>Sanga</Link>
        
        <div className={styles.headerActions}>
          {user ? (
            <div className={styles.userInfo}>
              <Link href="/?action=create" className={styles.createBtn}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Create Post
              </Link>
              <div className={styles.userWelcome}>
                <span className={styles.username}>@{user.username}</span>
              </div>
              <form action={logoutAction} method="POST">
                <button type="submit" className={styles.logoutBtn}>
                  Logout
                </button>
              </form>
            </div>
          ) : (
            <div className={styles.authButtons}>
              <Link href="/login" className={styles.loginBtn}>
                Login
              </Link>
              <Link href="/register" className={styles.registerBtn}>
                Register
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className={styles.main}>
        {/* Centered Feed */}
        <section className={styles.feedSection}>
          <div className={styles.feedHeader}>
            <h2 className={styles.sectionTitle}>Explore Feed</h2>
          </div>

          {posts.length === 0 ? (
            <div className={`${styles.emptyState} glass`}>
              <div className={styles.emptyStateTitle}>No Posts Yet</div>
              <p>Be the first to share a photo or video with the community!</p>
            </div>
          ) : (
            posts.map((post) => (
              <article key={post.id} className={`${styles.videoCard} glass`}>
                <div className={styles.videoPlayerContainer}>
                  {post.mediaType === 'video' ? (
                    <video
                      src={post.mediaUrl}
                      className={styles.videoPlayer}
                      controls
                      preload="metadata"
                    />
                  ) : (
                    <img
                      src={post.mediaUrl}
                      alt={post.title}
                      className={styles.imagePlayer}
                      loading="lazy"
                    />
                  )}
                </div>
                
                <div className={styles.videoInfo}>
                  <div className={styles.videoHeader}>
                    <h3 className={styles.videoTitle}>{post.title}</h3>
                    
                    {/* Options Menu (Only for post owner) - Pure HTML <details> */}
                    {user && user.username === post.username && (
                      <details className={styles.menuContainer}>
                        <summary className={styles.menuBtn} title="Options">
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="1" />
                            <circle cx="12" cy="5" r="1" />
                            <circle cx="12" cy="19" r="1" />
                          </svg>
                        </summary>
                        
                        <div className={styles.dropdown}>
                          <Link 
                            href={`/?action=edit&id=${post.id}`}
                            className={styles.dropdownItem}
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                            </svg>
                            Edit
                          </Link>
                          <form action={deletePostAction} method="POST" style={{ display: 'inline' }}>
                            <input type="hidden" name="postId" value={post.id} />
                            <button 
                              type="submit" 
                              className={`${styles.dropdownItem} ${styles.deleteItem}`}
                              onClick={(e) => {
                                if (!confirm('Are you sure you want to delete this post?')) {
                                  e.preventDefault();
                                }
                              }}
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                <line x1="10" y1="11" x2="10" y2="17" />
                                <line x1="14" y1="11" x2="14" y2="17" />
                              </svg>
                              Delete
                            </button>
                          </form>
                        </div>
                      </details>
                    )}
                  </div>
                  
                  {post.description && (
                    <p className={styles.videoDesc}>{post.description}</p>
                  )}
                  
                  <div className={styles.videoMeta}>
                    <div className={styles.uploader}>
                      <div className={styles.avatar}>
                        {post.username.charAt(0).toUpperCase()}
                      </div>
                      <span>@{post.username}</span>
                    </div>
                    <time dateTime={post.createdAt}>
                      {formatDate(post.createdAt)}
                    </time>
                  </div>
                </div>
              </article>
            ))
          )}

          {/* Bottom Auth Prompt for anonymous users */}
          {!user && (
            <div className={`${styles.authPromptCard} glass`}>
              <div className={styles.authPromptTitle}>Want to share your own photos and videos?</div>
              <p className={styles.authPromptText}>
                Join Sanga today to publish posts, write descriptions, and share them with the community.
              </p>
              <Link href="/register" className={styles.authPromptBtn}>
                Get Started
              </Link>
            </div>
          )}
        </section>
      </main>

      {/* Create Post Modal (URL Parameter Driven) */}
      {action === 'create' && user && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass`}>
            <Link href="/" className={styles.closeBtn}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </Link>

            <h3 className={styles.modalTitle}>Create New Post</h3>

            <form className={styles.form} action={createPostAction} method="POST" encType="multipart/form-data">
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="modal-post-title">
                  Title
                </label>
                <input
                  type="text"
                  id="modal-post-title"
                  name="title"
                  placeholder="Give your post a title"
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="modal-post-desc">
                  Description (Optional)
                </label>
                <textarea
                  id="modal-post-desc"
                  name="description"
                  placeholder="Describe your photo or video..."
                  className={styles.textarea}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="modal-post-media">
                  Photo or Video File
                </label>
                <input
                  type="file"
                  id="modal-post-media"
                  name="media"
                  accept="image/*,video/*"
                  className={styles.input}
                  required
                />
              </div>

              <button type="submit" className={styles.submitBtn}>
                Publish Post
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Post Modal (URL Parameter Driven) */}
      {action === 'edit' && editingPost && user && editingPost.username === user.username && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass`}>
            <Link href="/" className={styles.closeBtn}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </Link>

            <h3 className={styles.modalTitle}>Edit Post Details</h3>

            <form className={styles.form} action={updatePostAction} method="POST">
              <input type="hidden" name="postId" value={editingPost.id} />

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="edit-post-title">
                  Title
                </label>
                <input
                  type="text"
                  id="edit-post-title"
                  name="title"
                  defaultValue={editingPost.title}
                  placeholder="Give your post a title"
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="edit-post-desc">
                  Description (Optional)
                </label>
                <textarea
                  id="edit-post-desc"
                  name="description"
                  defaultValue={editingPost.description || ''}
                  placeholder="Describe your photo or video..."
                  className={styles.textarea}
                />
              </div>

              <button type="submit" className={styles.submitBtn}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
