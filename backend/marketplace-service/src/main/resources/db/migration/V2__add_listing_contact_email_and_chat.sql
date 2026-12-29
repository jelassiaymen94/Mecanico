ALTER TABLE listing
    ADD COLUMN contact_email VARCHAR(180) NULL AFTER seller_id;

CREATE TABLE conversation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    listing_id BIGINT NOT NULL,
    listing_title VARCHAR(180) NOT NULL,
    seller_id VARCHAR(64) NOT NULL,
    buyer_id VARCHAR(64) NOT NULL,
    last_message VARCHAR(255),
    last_message_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_conversation_listing_buyer (listing_id, buyer_id),
    INDEX idx_conversation_seller (seller_id),
    INDEX idx_conversation_buyer (buyer_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

CREATE TABLE chat_message (
    id BIGINT NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT NOT NULL,
    sender_id VARCHAR(64) NOT NULL,
    content VARCHAR(1000) NOT NULL,
    sent_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_chat_message_conversation (conversation_id),
    CONSTRAINT fk_chat_message_conversation
        FOREIGN KEY (conversation_id) REFERENCES conversation (id)
        ON DELETE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
