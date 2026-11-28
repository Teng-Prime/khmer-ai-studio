const multer = require('multer');

function errorHandler(err, req, res, next) {
  console.error('[Error]', err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'ទំហំឯកសារធំពេក (អតិបរមា 5GB)',
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const response = {
    success: false,
    message: err.message || 'មានបញ្ហាប្រព័ន្ធខាងក្នុង (Internal Server Error)',
  };

  if (err.errors) {
    response.errors = err.errors;
  }

  if (process.env.NODE_ENV === 'development' && statusCode === 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

module.exports = errorHandler;
