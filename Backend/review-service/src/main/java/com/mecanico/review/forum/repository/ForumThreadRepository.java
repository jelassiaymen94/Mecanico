package com.mecanico.review.forum.repository;

import com.mecanico.review.forum.domain.ForumThread;
import com.mecanico.review.forum.domain.ThreadStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Collection;

public interface ForumThreadRepository extends MongoRepository<ForumThread, String> {

    Page<ForumThread> findByStatusIn(Collection<ThreadStatus> statuses, Pageable pageable);

    Page<ForumThread> findByCategoryIdAndStatusIn(String categoryId, Collection<ThreadStatus> statuses,
                                                  Pageable pageable);

    Page<ForumThread> findByStatus(ThreadStatus status, Pageable pageable);

    Page<ForumThread> findByCategoryIdAndStatus(String categoryId, ThreadStatus status, Pageable pageable);

    Page<ForumThread> findByCategoryId(String categoryId, Pageable pageable);

    long countByStatusIn(Collection<ThreadStatus> statuses);
}
