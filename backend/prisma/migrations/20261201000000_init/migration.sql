-- Extensões necessárias (idempotente; também habilitadas pelo script de init do container)
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "NotePosition" AS ENUM ('TOP', 'HEART', 'BASE', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "GenderHint" AS ENUM ('MASCULINE', 'FEMININE');

-- CreateEnum
CREATE TYPE "IntensityLevel" AS ENUM ('SOFT', 'MODERATE', 'INTENSE');

-- CreateEnum
CREATE TYPE "Occasion" AS ENUM ('WORK', 'GYM', 'DAILY', 'DATE', 'PARTY', 'FORMAL', 'OUTDOOR', 'CASUAL', 'SPECIAL');

-- CreateEnum
CREATE TYPE "RecommendationMode" AS ENUM ('FAVORITES', 'PREFERENCES');

-- CreateEnum
CREATE TYPE "RecommendationStatus" AS ENUM ('OK', 'INSUFFICIENT');

-- CreateEnum
CREATE TYPE "ExplanationSource" AS ENUM ('LLM', 'TEMPLATE', 'NONE');

-- CreateEnum
CREATE TYPE "FeedbackType" AS ENUM ('LIKE', 'DISLIKE', 'ALREADY_KNOWN');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "houses" (
    "id" UUID NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT,
    "founded" INTEGER,
    "type" TEXT,
    "portrait" TEXT,
    "source_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "houses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notes" (
    "id" UUID NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "label_pt" TEXT,
    "aliases" TEXT[],
    "material_family" TEXT,
    "origin" TEXT,
    "smell" TEXT,
    "source_url" TEXT,
    "search_text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfumes" (
    "id" UUID NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "house_id" UUID NOT NULL,
    "year" INTEGER,
    "perfumers" TEXT[],
    "concentration" TEXT,
    "family" TEXT NOT NULL,
    "secondary_family" TEXT,
    "characters" TEXT[],
    "seasons" TEXT[],
    "times_of_day" TEXT[],
    "description" TEXT NOT NULL,
    "popularity_rank" INTEGER,
    "source_url" TEXT NOT NULL,
    "image_url" TEXT,
    "gender_hint" "GenderHint",
    "gender_source" TEXT,
    "search_text" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfumes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfume_notes" (
    "perfume_id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "position" "NotePosition" NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "perfume_notes_pkey" PRIMARY KEY ("perfume_id","note_id","position")
);

-- CreateTable
CREATE TABLE "catalog_imports" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "status" "ImportStatus" NOT NULL,
    "stats" JSONB,
    "error" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "catalog_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfume_features" (
    "perfume_id" UUID NOT NULL,
    "intensity_score" DOUBLE PRECISION NOT NULL,
    "intensity_level" "IntensityLevel" NOT NULL,
    "intensity_source" TEXT NOT NULL,
    "classifier_version" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfume_features_pkey" PRIMARY KEY ("perfume_id")
);

-- CreateTable
CREATE TABLE "perfume_occasion_scores" (
    "perfume_id" UUID NOT NULL,
    "occasion" "Occasion" NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "reasons" JSONB NOT NULL,
    "classifier_version" TEXT NOT NULL,

    CONSTRAINT "perfume_occasion_scores_pkey" PRIMARY KEY ("perfume_id","occasion")
);

-- CreateTable
CREATE TABLE "perfume_embeddings" (
    "id" UUID NOT NULL,
    "perfume_id" UUID NOT NULL,
    "model" TEXT NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "template_version" TEXT NOT NULL,
    "text_hash" TEXT NOT NULL,
    "embedding" vector(1024) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "perfume_embeddings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "query_embedding_cache" (
    "hash" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "embedding" vector(1024) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "query_embedding_cache_pkey" PRIMARY KEY ("hash")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "replaced_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preference_profiles" (
    "user_id" UUID NOT NULL,
    "favorite_families" TEXT[],
    "liked_note_ids" UUID[],
    "disliked_note_ids" UUID[],
    "preferred_styles" TEXT[],
    "intensity" "IntensityLevel",
    "preferred_occasions" "Occasion"[],
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preference_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_favorite_perfumes" (
    "user_id" UUID NOT NULL,
    "perfume_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_favorite_perfumes_pkey" PRIMARY KEY ("user_id","perfume_id")
);

-- CreateTable
CREATE TABLE "recommendation_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "mode" "RecommendationMode" NOT NULL,
    "input" JSONB NOT NULL,
    "occasions" "Occasion"[],
    "parent_request_id" UUID,
    "refinement" TEXT,
    "status" "RecommendationStatus" NOT NULL,
    "summary" TEXT,
    "ranking_version" TEXT NOT NULL,
    "classifier_version" TEXT NOT NULL,
    "embedding_model" TEXT NOT NULL,
    "explanation_source" "ExplanationSource" NOT NULL,
    "llm_model" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recommendation_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommendation_items" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "perfume_id" UUID NOT NULL,
    "rank" INTEGER NOT NULL,
    "final_score" DOUBLE PRECISION NOT NULL,
    "compatibility" INTEGER NOT NULL,
    "score_breakdown" JSONB NOT NULL,
    "occasion_fit" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "occasion_note" TEXT,
    "highlighted_notes" TEXT[],

    CONSTRAINT "recommendation_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommendation_feedback" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "type" "FeedbackType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recommendation_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "houses_source_id_key" ON "houses"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "notes_source_id_key" ON "notes"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "notes_name_key" ON "notes"("name");

-- CreateIndex
CREATE INDEX "notes_search_text_trgm_idx" ON "notes" USING GIN ("search_text" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "perfumes_source_id_key" ON "perfumes"("source_id");

-- CreateIndex
CREATE INDEX "perfumes_house_id_idx" ON "perfumes"("house_id");

-- CreateIndex
CREATE INDEX "perfumes_search_text_trgm_idx" ON "perfumes" USING GIN ("search_text" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "perfume_notes_note_id_idx" ON "perfume_notes"("note_id");

-- CreateIndex
CREATE INDEX "perfume_occasion_scores_occasion_score_idx" ON "perfume_occasion_scores"("occasion", "score");

-- CreateIndex
CREATE INDEX "perfume_embeddings_model_idx" ON "perfume_embeddings"("model");

-- CreateIndex
CREATE UNIQUE INDEX "perfume_embeddings_perfume_id_model_key" ON "perfume_embeddings"("perfume_id", "model");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "recommendation_requests_user_id_created_at_idx" ON "recommendation_requests"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "recommendation_items_request_id_perfume_id_key" ON "recommendation_items"("request_id", "perfume_id");

-- CreateIndex
CREATE INDEX "recommendation_feedback_user_id_type_idx" ON "recommendation_feedback"("user_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "recommendation_feedback_user_id_item_id_type_key" ON "recommendation_feedback"("user_id", "item_id", "type");

-- AddForeignKey
ALTER TABLE "perfumes" ADD CONSTRAINT "perfumes_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfume_notes" ADD CONSTRAINT "perfume_notes_perfume_id_fkey" FOREIGN KEY ("perfume_id") REFERENCES "perfumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfume_notes" ADD CONSTRAINT "perfume_notes_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "notes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfume_features" ADD CONSTRAINT "perfume_features_perfume_id_fkey" FOREIGN KEY ("perfume_id") REFERENCES "perfumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfume_occasion_scores" ADD CONSTRAINT "perfume_occasion_scores_perfume_id_fkey" FOREIGN KEY ("perfume_id") REFERENCES "perfumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfume_embeddings" ADD CONSTRAINT "perfume_embeddings_perfume_id_fkey" FOREIGN KEY ("perfume_id") REFERENCES "perfumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preference_profiles" ADD CONSTRAINT "user_preference_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_favorite_perfumes" ADD CONSTRAINT "user_favorite_perfumes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_favorite_perfumes" ADD CONSTRAINT "user_favorite_perfumes_perfume_id_fkey" FOREIGN KEY ("perfume_id") REFERENCES "perfumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_requests" ADD CONSTRAINT "recommendation_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_requests" ADD CONSTRAINT "recommendation_requests_parent_request_id_fkey" FOREIGN KEY ("parent_request_id") REFERENCES "recommendation_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_items" ADD CONSTRAINT "recommendation_items_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "recommendation_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_items" ADD CONSTRAINT "recommendation_items_perfume_id_fkey" FOREIGN KEY ("perfume_id") REFERENCES "perfumes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_feedback" ADD CONSTRAINT "recommendation_feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_feedback" ADD CONSTRAINT "recommendation_feedback_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "recommendation_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Índice vetorial HNSW (distância de cosseno). Criado manualmente porque o Prisma não
-- representa índices HNSW; não deixe migrations futuras removerem este índice.
CREATE INDEX "perfume_embeddings_hnsw_idx" ON "perfume_embeddings" USING hnsw ("embedding" vector_cosine_ops);
