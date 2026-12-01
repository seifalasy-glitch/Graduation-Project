-- V9: database side of the 1 Dec 2026 contract changes in docs/openapi.yaml
-- (AI chat is course-only, FAQ materials, AI answer types and drafts, ticket replies
-- and FAQ, announcements, direct emails, one email queue, notifications, AI usage log).
-- No Java code used these tables before V9, so their old columns can change freely.


-- =========================================================== AI CHAT
-- Every chat belongs to one course (POST /ai/conversations needs offeringId).
-- Chats without a course were only test data: remove them with their messages.
DELETE FROM ai_citation WHERE message_id IN (
    SELECT m.message_id FROM ai_message m
    JOIN ai_conversation c ON c.conversation_id = m.conversation_id
    WHERE c.offering_id IS NULL);
DELETE FROM ai_message WHERE conversation_id IN (
    SELECT conversation_id FROM ai_conversation WHERE offering_id IS NULL);
UPDATE ticket SET conversation_id = NULL WHERE conversation_id IN (
    SELECT conversation_id FROM ai_conversation WHERE offering_id IS NULL);
DELETE FROM ai_conversation WHERE offering_id IS NULL;
ALTER TABLE ai_conversation ALTER COLUMN offering_id SET NOT NULL;
-- (the FK to course_offering already exists: fk_ai_conversation_offering in V1)

-- DOCTOR = the doctor's reply to an escalated chat, shown inside the same chat.
ALTER TABLE ai_message DROP CONSTRAINT chk_message_sender;
ALTER TABLE ai_message ADD CONSTRAINT chk_message_sender
    CHECK (sender IN ('USER', 'ASSISTANT', 'DOCTOR'));
ALTER TABLE ai_message ADD COLUMN doctor_id bigint REFERENCES users (user_id);
ALTER TABLE ai_message ADD CONSTRAINT chk_message_doctor
    CHECK ((sender = 'DOCTOR') = (doctor_id IS NOT NULL));

-- answerType (AiAnswerType): what kind of answer the assistant gave; null on USER / DOCTOR.
ALTER TABLE ai_message ADD COLUMN answer_type varchar(20);
ALTER TABLE ai_message ADD CONSTRAINT chk_message_answer_type
    CHECK (answer_type IN ('COURSE', 'NOT_FOUND', 'OFF_TOPIC', 'SMALL_TALK', 'DATA', 'DRAFT'));
ALTER TABLE ai_message ADD CONSTRAINT chk_message_answer_type_only_assistant
    CHECK (sender = 'ASSISTANT' OR answer_type IS NULL);

-- data (AiDataTable) for DATA answers: {"columns": [...], "rows": [[...], ...]}.
-- Real student names are stored here (after the backend swapped the placeholders back).
ALTER TABLE ai_message ADD COLUMN data jsonb;
-- The draft of a DRAFT answer lives in announcement / direct_email (FKs added below).


-- ========================================================= MATERIALS
-- Old rows may have nulls in kind / ai_enabled / ai_status: give them safe values first.
UPDATE course_material SET kind = 'LECTURE' WHERE kind IS NULL;
UPDATE course_material SET ai_enabled = false WHERE ai_enabled IS NULL;
UPDATE course_material SET ai_status = 'PENDING' WHERE ai_status IS NULL;

ALTER TABLE course_material ALTER COLUMN kind SET DEFAULT 'LECTURE';
ALTER TABLE course_material ALTER COLUMN kind SET NOT NULL;
ALTER TABLE course_material ADD CONSTRAINT chk_material_kind
    CHECK (kind IN ('LECTURE', 'SYLLABUS', 'READING', 'FAQ'));

-- aiEnabled turns ON by itself when ai_status becomes PARSED (backend rule);
-- the doctor can switch it off per file.
ALTER TABLE course_material ALTER COLUMN ai_enabled SET DEFAULT false;
ALTER TABLE course_material ALTER COLUMN ai_enabled SET NOT NULL;

-- Processing starts at upload: PENDING -> PROCESSING -> PARSED or FAILED.
ALTER TABLE course_material ALTER COLUMN ai_status SET DEFAULT 'PENDING';
ALTER TABLE course_material ALTER COLUMN ai_status SET NOT NULL;
ALTER TABLE course_material ADD CONSTRAINT chk_material_ai_status
    CHECK (ai_status IN ('PENDING', 'PROCESSING', 'PARSED', 'FAILED'));
ALTER TABLE course_material ADD CONSTRAINT chk_material_ai_enabled_needs_parsed
    CHECK (NOT ai_enabled OR ai_status = 'PARSED');

-- FAQ = the doctors' answers to escalated questions; it has no PDF.
-- Every other kind is an uploaded file. One FAQ material per course (created on the
-- first "add to FAQ"). A FAQ is never deleted (it has no file_asset.deleted_at);
-- the doctor switches it off with ai_enabled instead.
ALTER TABLE course_material ALTER COLUMN file_asset_id DROP NOT NULL;
ALTER TABLE course_material ADD CONSTRAINT chk_material_file_unless_faq
    CHECK ((kind = 'FAQ') = (file_asset_id IS NULL));
CREATE UNIQUE INDEX uq_material_one_faq_per_offering
    ON course_material (offering_id) WHERE kind = 'FAQ';


-- =========================================================== TICKETS
-- An OPEN ticket has no doctor yet: doctor_id is set by POST /tickets/{id}/take.
ALTER TABLE ticket ALTER COLUMN doctor_id DROP NOT NULL;

ALTER TABLE ticket ADD CONSTRAINT chk_ticket_status
    CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED'));
ALTER TABLE ticket ADD CONSTRAINT chk_ticket_decision
    CHECK (decision IN ('ACCEPTED', 'REJECTED'));

-- source: GENERAL = opened by the student; AI_ESCALATION = "Ask the doctor" from an AI chat.
ALTER TABLE ticket ADD COLUMN source varchar(20) NOT NULL DEFAULT 'GENERAL';
UPDATE ticket SET source = 'AI_ESCALATION' WHERE conversation_id IS NOT NULL;
ALTER TABLE ticket ADD CONSTRAINT chk_ticket_source
    CHECK (source IN ('GENERAL', 'AI_ESCALATION'));
ALTER TABLE ticket ADD CONSTRAINT chk_ticket_escalation_has_chat
    CHECK ((source = 'AI_ESCALATION') = (conversation_id IS NOT NULL));

-- The doctor's answer. Resolving needs a decision (GENERAL) or a reply (AI_ESCALATION).
ALTER TABLE ticket ADD COLUMN reply text;
ALTER TABLE ticket ADD COLUMN replied_at timestamp without time zone;
ALTER TABLE ticket ADD CONSTRAINT chk_ticket_reply_time
    CHECK ((reply IS NULL) = (replied_at IS NULL));
ALTER TABLE ticket ADD CONSTRAINT chk_ticket_resolved_has_answer
    CHECK (status <> 'RESOLVED'
        OR (source = 'GENERAL' AND decision IS NOT NULL)
        OR (source = 'AI_ESCALATION' AND reply IS NOT NULL));

-- in_faq = this Q&A is a chunk of the course FAQ that the AI may use
-- (PATCH /tickets/{id}/faq switches that chunk's active flag).
ALTER TABLE ticket ADD COLUMN in_faq boolean NOT NULL DEFAULT false;
ALTER TABLE ticket ADD CONSTRAINT chk_ticket_faq_needs_reply
    CHECK (NOT in_faq OR (source = 'AI_ESCALATION' AND reply IS NOT NULL));

-- The FAQ chunk made from a ticket (at most one per ticket).
ALTER TABLE knowledge_chunk ADD COLUMN ticket_id bigint REFERENCES ticket (ticket_id);
ALTER TABLE knowledge_chunk ADD CONSTRAINT uq_chunk_ticket UNIQUE (ticket_id);

-- Default category of AI_ESCALATION tickets.
INSERT INTO ticket_category (name, active) VALUES ('Course question', true)
ON CONFLICT (name) DO NOTHING;


-- ============================================ ANNOUNCEMENTS & EMAILS
-- Flow for both (same as Grade Send): DRAFT -> edit -> SENT (or CANCELLED).
-- The AI chat creates the same DRAFT rows (created_by_ai) and never sends them.

-- Lets announcement check that its group belongs to its course.
ALTER TABLE student_group ADD CONSTRAINT uq_student_group_offering UNIQUE (group_id, offering_id);

CREATE TABLE announcement (
    announcement_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    offering_id     bigint NOT NULL REFERENCES course_offering (offering_id),
    group_id        bigint,                    -- null = the whole course
    doctor_id       bigint NOT NULL REFERENCES users (user_id),
    title           varchar(150) NOT NULL,
    body            text NOT NULL,
    status          varchar(20) NOT NULL DEFAULT 'DRAFT',
    created_by_ai   boolean NOT NULL DEFAULT false,
    created_at      timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at         timestamp without time zone,
    CONSTRAINT fk_announcement_group FOREIGN KEY (group_id, offering_id)
        REFERENCES student_group (group_id, offering_id),
    CONSTRAINT chk_announcement_status CHECK (status IN ('DRAFT', 'SENT', 'CANCELLED')),
    CONSTRAINT chk_announcement_sent_at CHECK ((status = 'SENT') = (sent_at IS NOT NULL))
);
CREATE INDEX idx_announcement_offering ON announcement (offering_id, sent_at DESC);

-- Email to students the doctor chose. The backend checks each enrollment is in offering_id.
CREATE TABLE direct_email (
    direct_email_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    offering_id     bigint NOT NULL REFERENCES course_offering (offering_id),
    doctor_id       bigint NOT NULL REFERENCES users (user_id),
    subject         varchar(150) NOT NULL,
    body            text NOT NULL,
    status          varchar(20) NOT NULL DEFAULT 'DRAFT',
    created_by_ai   boolean NOT NULL DEFAULT false,
    created_at      timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at         timestamp without time zone,
    CONSTRAINT chk_direct_email_status CHECK (status IN ('DRAFT', 'SENT', 'CANCELLED')),
    CONSTRAINT chk_direct_email_sent_at CHECK ((status = 'SENT') = (sent_at IS NOT NULL))
);
CREATE INDEX idx_direct_email_doctor ON direct_email (doctor_id, created_at DESC);

CREATE TABLE direct_email_recipient (
    direct_email_id bigint NOT NULL REFERENCES direct_email (direct_email_id) ON DELETE CASCADE,
    enrollment_id   bigint NOT NULL REFERENCES enrollment (enrollment_id),
    PRIMARY KEY (direct_email_id, enrollment_id)
);

-- AiDraft.draftId = announcement_id or direct_email_id (at most one per message).
ALTER TABLE ai_message ADD COLUMN announcement_id bigint REFERENCES announcement (announcement_id);
ALTER TABLE ai_message ADD COLUMN direct_email_id bigint REFERENCES direct_email (direct_email_id);
ALTER TABLE ai_message ADD CONSTRAINT chk_message_one_draft
    CHECK (num_nonnulls(announcement_id, direct_email_id) <= 1);
ALTER TABLE ai_message ADD CONSTRAINT chk_message_draft_only_assistant
    CHECK (sender = 'ASSISTANT' OR num_nonnulls(announcement_id, direct_email_id) = 0);


-- ======================================================= EMAIL QUEUE
-- ONE queue for grade emails, announcements, direct emails and ticket emails,
-- so they all share one daily limit. One row = one email to one person.
-- A background sender picks QUEUED rows (and SCHEDULED rows whose scheduled_for
-- has passed) with SELECT ... FOR UPDATE SKIP LOCKED. Today's count =
-- rows with state SENT and sent_at today; over the limit -> SCHEDULED for after
-- the reset. Failures retry a few times, then FAILED (retry-failed queues them again).
-- Sender: the system mailbox, from_name "Dr. X via EduSync", reply_to = the doctor.
-- For grade emails the sender also copies state/attempts/error/sent_at into
-- grade_email (GradeEmail in the contract reads them from there).
-- Password reset, registration and attendance-warning emails are still sent
-- at once (not queued) for now.
CREATE TABLE email_outbox (
    outbox_id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    to_user_id          bigint REFERENCES users (user_id),
    to_email            varchar(255) NOT NULL,
    from_name           varchar(200) NOT NULL,
    reply_to            varchar(255),
    subject             varchar(255) NOT NULL,
    body                text NOT NULL,
    state               varchar(20) NOT NULL DEFAULT 'QUEUED',
    scheduled_for       timestamp without time zone,
    attempts            integer NOT NULL DEFAULT 0,
    error               text,
    provider_message_id varchar(255),
    created_at          timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at             timestamp without time zone,
    -- where it came from (at most one)
    grade_email_id      bigint REFERENCES grade_email (grade_email_id),
    announcement_id     bigint REFERENCES announcement (announcement_id),
    direct_email_id     bigint REFERENCES direct_email (direct_email_id),
    ticket_id           bigint REFERENCES ticket (ticket_id),
    CONSTRAINT chk_outbox_state CHECK (state IN ('QUEUED', 'SCHEDULED', 'SENT', 'FAILED')),
    CONSTRAINT chk_outbox_sent_at CHECK ((state = 'SENT') = (sent_at IS NOT NULL)),
    CONSTRAINT chk_outbox_scheduled CHECK (state <> 'SCHEDULED' OR scheduled_for IS NOT NULL),
    CONSTRAINT chk_outbox_attempts CHECK (attempts >= 0),
    CONSTRAINT chk_outbox_one_source
        CHECK (num_nonnulls(grade_email_id, announcement_id, direct_email_id, ticket_id) <= 1),
    -- a student never gets the same email twice
    CONSTRAINT uq_outbox_grade_email UNIQUE (grade_email_id),
    CONSTRAINT uq_outbox_announcement_user UNIQUE (announcement_id, to_user_id),
    CONSTRAINT uq_outbox_direct_email_user UNIQUE (direct_email_id, to_user_id)
);
CREATE INDEX idx_outbox_waiting ON email_outbox (scheduled_for NULLS FIRST, outbox_id)
    WHERE state IN ('QUEUED', 'SCHEDULED');
CREATE INDEX idx_outbox_sent_at ON email_outbox (sent_at) WHERE state = 'SENT';
CREATE INDEX idx_outbox_announcement ON email_outbox (announcement_id) WHERE announcement_id IS NOT NULL;
CREATE INDEX idx_outbox_direct_email ON email_outbox (direct_email_id) WHERE direct_email_id IS NOT NULL;

-- Grade emails use the same states as the queue (EmailState) plus DRAFT.
ALTER TABLE grade_email ADD COLUMN scheduled_for timestamp without time zone;
ALTER TABLE grade_email ADD CONSTRAINT chk_grade_email_state
    CHECK (state IN ('DRAFT', 'QUEUED', 'SCHEDULED', 'SENT', 'FAILED'));


-- ===================================================== NOTIFICATIONS
-- The bell. link = app path to open, e.g. /tickets/42.
CREATE TABLE notification (
    notification_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         bigint NOT NULL REFERENCES users (user_id),
    type            varchar(30) NOT NULL,
    title           varchar(200) NOT NULL,
    body            text,
    link            varchar(500),
    created_at      timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at         timestamp without time zone,
    CONSTRAINT chk_notification_type CHECK (type IN ('ANNOUNCEMENT', 'TICKET_NEW', 'TICKET_RESOLVED'))
);
CREATE INDEX idx_notification_user ON notification (user_id, created_at DESC);
CREATE INDEX idx_notification_unread ON notification (user_id) WHERE read_at IS NULL;


-- ====================================================== AI USAGE LOG
-- One row per question or "Improve with AI" call, also when no model was called
-- (provider NONE: small talk, off-topic, rate limited). Per-user limits are counted
-- from here (e.g. student 5/min + 30/day), and the thesis stats (tokens, latency,
-- answer types, Gemini vs Groq) come from here too.
CREATE TABLE ai_usage_log (
    usage_id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         bigint NOT NULL REFERENCES users (user_id),
    kind            varchar(20) NOT NULL,
    conversation_id bigint REFERENCES ai_conversation (conversation_id),
    message_id      bigint REFERENCES ai_message (message_id),
    provider        varchar(20) NOT NULL,
    model           varchar(100),
    answer_type     varchar(20),
    input_tokens    integer,
    output_tokens   integer,
    latency_ms      integer,
    success         boolean NOT NULL,
    error_code      varchar(50),
    created_at      timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_usage_kind CHECK (kind IN ('CHAT', 'COMPOSE')),
    CONSTRAINT chk_usage_provider CHECK (provider IN ('NONE', 'GEMINI', 'GROQ', 'OLLAMA')),
    CONSTRAINT chk_usage_answer_type
        CHECK (answer_type IN ('COURSE', 'NOT_FOUND', 'OFF_TOPIC', 'SMALL_TALK', 'DATA', 'DRAFT'))
);
CREATE INDEX idx_ai_usage_user_time ON ai_usage_log (user_id, created_at);
