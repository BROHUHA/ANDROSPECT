// Dependency Manager Controller
// Handles checking, downloading, and installing dependencies for Androspect

var exec = require('child_process').exec;
var shell = require('electron').shell;
var fs = require('fs');
var path = require('path');

// Download URLs for each dependency
var DOWNLOAD_URLS = {
    java: {
        win32: 'https://www.oracle.com/java/technologies/downloads/',
        linux: 'https://www.oracle.com/java/technologies/downloads/',
        darwin: 'https://www.oracle.com/java/technologies/downloads/'
    },
    node: {
        win32: 'https://nodejs.org/en/download/',
        linux: 'https://nodejs.org/en/download/',
        darwin: 'https://nodejs.org/en/download/'
    },
    npm: {
        win32: 'https://nodejs.org/en/download/',
        linux: 'https://nodejs.org/en/download/',
        darwin: 'https://nodejs.org/en/download/'
    },
    adb: {
        win32: 'https://developer.android.com/studio/releases/platform-tools',
        linux: 'https://developer.android.com/studio/releases/platform-tools',
        darwin: 'https://developer.android.com/studio/releases/platform-tools'
    }
};

// Check commands for each dependency
var CHECK_COMMANDS = {
    java: { cmd: 'java -version', versionRegex: /version\s+"?([\d._]+)"?/i, stderrVersion: true },
    node: { cmd: 'node --version', versionRegex: /v?([\d.]+)/, stderrVersion: false },
    npm: { cmd: 'npm --version', versionRegex: /([\d.]+)/, stderrVersion: false },
    electron: { cmd: 'npx electron --version', versionRegex: /v?([\d.]+)/, stderrVersion: false },
    adb: { cmd: 'adb version', versionRegex: /version\s+([\d.]+)/, stderrVersion: false }
};

app.controller("DepCtrl", function ($scope) {
    // Inherit parent scope's Log function
    var parentScope = $scope.$parent;

    // Initialize dependency states
    $scope.deps = {
        java: { installed: false, checked: false, checking: false, installing: false, version: null },
        node: { installed: false, checked: false, checking: false, installing: false, version: null },
        npm: { installed: false, checked: false, checking: false, installing: false, version: null },
        electron: { installed: false, checked: false, checking: false, installing: false, version: null },
        adb: { installed: false, checked: false, checking: false, installing: false, version: null },
        modules: { installed: false, checked: false, checking: false, installing: false, version: null }
    };

    $scope.depChecking = false;
    $scope.depLogs = [];

    // Dependency-specific log function
    $scope.depLog = function (msg, status) {
        var fontColor = 'white';
        if (status === 1) fontColor = '#21ba45';
        else if (status === 0) fontColor = '#db2828';
        else if (status === 2) fontColor = '#f2c037';

        $scope.depLogs.push({ date: new Date().toLocaleTimeString(), msg: msg, color: fontColor });

        // Also log to the main log panel
        if (parentScope && parentScope.Log) {
            parentScope.Log(msg, status);
        }

        if (!$scope.$$phase) $scope.$apply();

        // Auto-scroll the dep log
        setTimeout(function () {
            var logEl = document.getElementById('depLog');
            if (logEl) logEl.scrollTop = logEl.scrollHeight;
        }, 50);
    };


    // Check a single dependency
    $scope.checkDep = function (name) {
        if (name === 'modules') {
            $scope.checkNpmModules();
            return;
        }

        var config = CHECK_COMMANDS[name];
        if (!config) return;

        $scope.deps[name].checking = true;
        $scope.depLog('Checking ' + name + '...');

        exec(config.cmd, { timeout: 15000 }, function (error, stdout, stderr) {
            var output = config.stderrVersion ? (stderr || stdout) : (stdout || stderr);

            if (error) {
                $scope.deps[name].installed = false;
                $scope.deps[name].checked = true;
                $scope.deps[name].checking = false;
                $scope.deps[name].version = null;
                $scope.depLog(name + ' is NOT installed', 0);
            } else {
                var match = output.match(config.versionRegex);
                $scope.deps[name].installed = true;
                $scope.deps[name].checked = true;
                $scope.deps[name].checking = false;
                $scope.deps[name].version = match ? match[1] : 'detected';
                $scope.depLog(name + ' v' + $scope.deps[name].version + ' found', 1);
            }

            if (!$scope.$$phase) $scope.$apply();
        });
    };


    // Check if npm modules are installed in the app directory
    $scope.checkNpmModules = function () {
        $scope.deps.modules.checking = true;
        $scope.depLog('Checking npm modules...');

        var nodeModulesPath = path.join(__dirname, 'node_modules');
        var requiredModules = ['socket.io', 'angular', 'geoip-lite', 'fs-extra', 'homedir', 'semantic-ui'];
        var missingModules = [];

        requiredModules.forEach(function (mod) {
            var modPath = path.join(nodeModulesPath, mod);
            if (!fs.existsSync(modPath)) {
                missingModules.push(mod);
            }
        });

        if (missingModules.length === 0) {
            $scope.deps.modules.installed = true;
            $scope.deps.modules.version = requiredModules.length + ' modules verified';
            $scope.depLog('All required npm modules are installed', 1);
        } else {
            $scope.deps.modules.installed = false;
            $scope.deps.modules.version = null;
            $scope.depLog('Missing modules: ' + missingModules.join(', '), 0);
        }

        $scope.deps.modules.checked = true;
        $scope.deps.modules.checking = false;
        if (!$scope.$$phase) $scope.$apply();
    };


    // Check all dependencies
    $scope.checkAllDeps = function () {
        $scope.depChecking = true;
        $scope.depLog('=== Checking all dependencies ===', 2);

        var depNames = ['java', 'node', 'npm', 'electron', 'adb', 'modules'];
        var index = 0;

        function checkNext() {
            if (index >= depNames.length) {
                $scope.depChecking = false;
                $scope.depLog('=== Dependency check complete ===', 2);
                if (!$scope.$$phase) $scope.$apply();
                return;
            }

            var name = depNames[index];
            index++;

            // For non-command checks
            if (name === 'modules') {
                $scope.checkNpmModules();
                setTimeout(checkNext, 300);
                return;
            }

            var config = CHECK_COMMANDS[name];
            $scope.deps[name].checking = true;
            if (!$scope.$$phase) $scope.$apply();

            exec(config.cmd, { timeout: 15000 }, function (error, stdout, stderr) {
                var output = config.stderrVersion ? (stderr || stdout) : (stdout || stderr);

                if (error) {
                    $scope.deps[name].installed = false;
                    $scope.deps[name].version = null;
                    $scope.depLog(name + ' is NOT installed', 0);
                } else {
                    var match = output.match(config.versionRegex);
                    $scope.deps[name].installed = true;
                    $scope.deps[name].version = match ? match[1] : 'detected';
                    $scope.depLog(name + ' v' + $scope.deps[name].version + ' found', 1);
                }

                $scope.deps[name].checked = true;
                $scope.deps[name].checking = false;
                if (!$scope.$$phase) $scope.$apply();

                setTimeout(checkNext, 200);
            });
        }

        checkNext();
    };


    // Open download URL in external browser
    $scope.downloadDep = function (name) {
        var platform = process.platform;
        var urls = DOWNLOAD_URLS[name];

        if (!urls) {
            $scope.depLog('No download URL available for ' + name, 0);
            return;
        }

        var url = urls[platform] || urls['win32'];
        $scope.depLog('Opening download page for ' + name + '...', 2);
        shell.openExternal(url);
    };


    // Install npm dependency (electron or modules)
    $scope.installNpmDep = function (name) {
        if (name === 'modules') {
            $scope.installNpmModules();
        } else if (name === 'electron') {
            $scope.installElectron();
        }
    };


    // Install all npm modules from app/package.json
    $scope.installNpmModules = function () {
        $scope.deps.modules.installing = true;
        $scope.depLog('Running npm install in app directory...', 2);

        var appDir = __dirname;
        exec('npm install', { cwd: appDir, timeout: 120000 }, function (error, stdout, stderr) {
            if (error) {
                $scope.deps.modules.installing = false;
                $scope.depLog('npm install failed: ' + (error.message || error), 0);
            } else {
                $scope.deps.modules.installing = false;
                $scope.depLog('npm modules installed successfully!', 1);
                $scope.checkNpmModules(); // Re-check
            }
            if (!$scope.$$phase) $scope.$apply();
        });
    };


    // Install electron via npm in the root server directory
    $scope.installElectron = function () {
        $scope.deps.electron.installing = true;
        $scope.depLog('Running npm install electron...', 2);

        var serverDir = path.join(__dirname, '..');
        exec('npm install', { cwd: serverDir, timeout: 120000 }, function (error, stdout, stderr) {
            if (error) {
                $scope.deps.electron.installing = false;
                $scope.depLog('Electron install failed: ' + (error.message || error), 0);
            } else {
                $scope.deps.electron.installing = false;
                $scope.depLog('Electron installed successfully!', 1);
                $scope.checkDep('electron'); // Re-check
            }
            if (!$scope.$$phase) $scope.$apply();
        });
    };


    // Install all missing dependencies that can be auto-installed
    $scope.installAllMissing = function () {
        $scope.depLog('=== Installing all missing dependencies ===', 2);

        // Install npm-based deps
        if (!$scope.deps.modules.installed) {
            $scope.installNpmModules();
        }
        if (!$scope.deps.electron.installed) {
            $scope.installElectron();
        }

        // Open download pages for system-level deps
        var systemDeps = ['java', 'node', 'adb'];
        systemDeps.forEach(function (name) {
            if ($scope.deps[name].checked && !$scope.deps[name].installed) {
                $scope.downloadDep(name);
            }
        });
    };


    // Check if there are any missing dependencies
    $scope.hasMissingDeps = function () {
        for (var name in $scope.deps) {
            if ($scope.deps[name].checked && !$scope.deps[name].installed) {
                return true;
            }
        }
        return false;
    };


    // Check if all dependencies are installed
    $scope.allDepsInstalled = function () {
        for (var name in $scope.deps) {
            if (!$scope.deps[name].installed) {
                return false;
            }
        }
        return true;
    };


    // Auto-check dependencies when tab is first opened
    setTimeout(function () {
        $scope.checkAllDeps();
    }, 500);

});
