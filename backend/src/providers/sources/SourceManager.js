const { query } = require('../../config/database');
const internetArchive = require('./InternetArchiveConnector');
const wikimediaCommons = require('./WikimediaCommonsConnector');
const tmdb = require('./TMDBConnector');
const watchmode = require('./WatchmodeConnector');
const directUrl = require('./DirectUrlConnector');

class SourceManager {
  constructor() {
    this.connectors = {
      internet_archive: internetArchive,
      wikimedia_commons: wikimediaCommons,
      tmdb,
      watchmode,
      direct_url: directUrl,
    };
  }

  getConnector(name) {
    return this.connectors[name] || null;
  }

  /**
   * Search across enabled movie_sources (or a specific source),
   * record movie_scraping_jobs, and cache movie_metadata rows.
   */
  async searchAll(userId, queryText = '', filters = {}) {
    let sources = [];
    try {
      sources = await query('SELECT * FROM movie_sources WHERE is_enabled = TRUE');
    } catch (_) {
      sources = [
        { id: null, name: 'internet_archive', is_enabled: true },
        { id: null, name: 'wikimedia_commons', is_enabled: true },
      ];
    }

    const targetSources = filters.source
      ? sources.filter((s) => s.name === filters.source)
      : sources.filter((s) => s.name !== 'direct_url');

    const aggregated = [];
    const sourceErrors = [];

    const tasks = targetSources.map(async (src) => {
      const connector = this.getConnector(src.name);
      if (!connector) return;

      let jobId = null;
      try {
        const jobRes = await query(
          `INSERT INTO movie_scraping_jobs (user_id, source_id, source_website, query_text, filters, status, started_at)
           VALUES (?, ?, ?, ?, ?, 'running', NOW())`,
          [userId, src.id || null, src.base_url || src.name, queryText || '', JSON.stringify(filters)]
        );
        jobId = jobRes.insertId;
      } catch (_) {
        // DB logging optional if table not yet migrated
      }

      try {
        const items = await connector.search(queryText, filters);

        for (const item of items) {
          item.sourceId = src.id || null;
          try {
            const existing = await query(
              'SELECT id FROM movie_metadata WHERE source_id = ? AND external_id = ? LIMIT 1',
              [src.id, item.externalId]
            );
            if (existing[0]) {
              item.metadataId = existing[0].id;
            } else if (src.id) {
              const ins = await query(
                `INSERT INTO movie_metadata
                 (source_id, external_id, source_website, original_movie_url, title, description, poster_url, duration, release_year, original_language, country, genre, director, actors, category, license_info, import_permission_status, download_url, official_viewing_url)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  src.id,
                  item.externalId,
                  item.sourceWebsite,
                  item.originalMovieUrl,
                  item.title,
                  (item.description || '').slice(0, 2000),
                  item.posterUrl,
                  item.duration,
                  item.releaseYear,
                  item.originalLanguage,
                  item.country,
                  item.genre,
                  item.director,
                  item.actors,
                  item.category,
                  item.licenseInfo,
                  item.importPermissionStatus,
                  item.downloadUrl,
                  item.officialViewingUrl,
                ]
              );
              item.metadataId = ins.insertId;
            }
          } catch (_) {
            // ignore metadata cache error
          }
          aggregated.push(item);
        }

        if (jobId) {
          await query(
            "UPDATE movie_scraping_jobs SET status = 'completed', results_count = ?, completed_at = NOW() WHERE id = ?",
            [items.length, jobId]
          );
        }
      } catch (err) {
        sourceErrors.push({ source: src.name, error: err.message });
        if (jobId) {
          await query(
            "UPDATE movie_scraping_jobs SET status = 'failed', error_message = ?, completed_at = NOW() WHERE id = ?",
            [err.message, jobId]
          );
        }
      }
    });

    await Promise.allSettled(tasks);

    return {
      results: aggregated,
      total: aggregated.length,
      errors: sourceErrors,
    };
  }
}

module.exports = new SourceManager();
