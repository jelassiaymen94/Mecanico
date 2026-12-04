package com.mecanico.review.forum.repository;

import com.mecanico.review.forum.domain.ForumPost;
import com.mecanico.review.forum.domain.PostStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ForumPostRepository extends MongoRepository<ForumPost, String> {

    Page<ForumPost> findByThreadIdAndStatus(String threadId, PostStatus status, Pageable pageable);

    Page<ForumPost> findByThreadId(String threadId, Pageable pageable);

    long countByThreadIdAndStatus(String threadId, PostStatus status);

    void deleteByThreadId(String threadId);
}
