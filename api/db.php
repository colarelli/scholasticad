<?php
/**
 * Classe per gestione connessione database
 */

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    error_log("Database config file not found: " . $configPath);
    http_response_code(500);
    die(json_encode(['error' => 'Configuration file not found. Please copy config.php.example to config.php and configure it.']));
}

require_once $configPath;

class Database {
    private static $instance = null;
    private $connection;
    
    private function __construct() {
        try {
            $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
            $options = [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ];
            
            $this->connection = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $e) {
            error_log("Database connection error: " . $e->getMessage());
            http_response_code(500);
            die(json_encode(['error' => 'Database connection failed']));
        }
    }
    
    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }
    
    public function getConnection() {
        return $this->connection;
    }
    
    // Prevenire clonazione
    private function __clone() {}
    
    // Prevenire unserialize
    public function __wakeup() {
        throw new Exception("Cannot unserialize singleton");
    }
}

