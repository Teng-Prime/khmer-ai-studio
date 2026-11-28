const { query } = require('../config/database');
const sourceManager = require('../providers/sources/SourceManager');

const DISCOVERY_CATEGORIES = [
  { id: 'popular', label: 'ភាពយន្តពេញនិយម (Popular Movies)' },
  { id: 'latest', label: 'ភាពយន្តថ្មីៗ (Latest Movies)' },
  { id: 'chinese', label: 'ភាពយន្តចិន (Chinese Movies)' },
  { id: 'korean', label: 'រឿងភាគកូរ៉េ (Korean Dramas)' },
  { id: 'japanese', label: 'ភាពយន្តជប៉ុន (Japanese Movies)' },
  { id: 'thai', label: 'ភាពយន្តថៃ (Thai Movies)' },
  { id: 'english', label: 'ភាពយន្តអង់គ្លេស (English Movies)' },
  { id: 'animation', label: 'គំនូរជីវចល (Animation)' },
  { id: 'tv_series', label: 'រឿងភាគទូរទស្សន៍ (TV Series)' },
  { id: 'public_domain', label: 'ភាពយន្តសាធារណៈ (Public Domain)' },
];

/**
 * GET /api/discovery/search
 */
async function searchMovies(req, res, next) {
  try {
    const {
      q = '',
      language = '',
      country = '',
      year = '',
      genre = '',
      actor = '',
      person = '',
      director = '',
      category = 'popular',
      source = '',
      importableOnly = '',
      page = 1,
      limit = 18,
    } = req.query;

    const result = await sourceManager.searchAll(req.user.id, q, {
      language,
      country,
      year,
      genre,
      actor: actor || person,
      director,
      category,
      source,
      importableOnly,
      page: Number(page) || 1,
      limit: Number(limit) || 18,
    });

    res.json({
      success: true,
      data: result.results,
      total: result.total,
      errors: result.errors,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/discovery/categories
 */
function getCategories(req, res) {
  res.json({
    success: true,
    data: DISCOVERY_CATEGORIES,
  });
}

/**
 * GET /api/discovery/history
 */
async function getHistory(req, res, next) {
  try {
    const scrapingJobs = await query(
      `SELECT sj.*, ms.display_name AS source_name
       FROM movie_scraping_jobs sj
       LEFT JOIN movie_sources ms ON ms.id = sj.source_id
       WHERE sj.user_id = ?
       ORDER BY sj.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    const downloadJobs = await query(
      `SELECT dj.*, ms.display_name AS source_name, mi.license_info, mi.original_movie_url
       FROM movie_download_jobs dj
       LEFT JOIN movie_sources ms ON ms.id = dj.source_id
       LEFT JOIN movie_imports mi ON mi.download_job_id = dj.id
       WHERE dj.user_id = ?
       ORDER BY dj.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        scrapingJobs,
        downloadJobs,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  searchMovies,
  getCategories,
  getHistory,
};
