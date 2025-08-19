const { verificarToken, verificarPermisos } = require('./usuarios');

// Middleware para verificar autenticación
function autenticar(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '') || 
                  req.cookies?.token || 
                  req.query.token;
    
    if (!token) {
        return res.status(401).json({ 
            error: 'Token de autenticación requerido' 
        });
    }
    
    const resultado = verificarToken(token);
    if (!resultado.valido) {
        return res.status(401).json({ 
            error: resultado.mensaje 
        });
    }
    
    req.usuario = resultado.usuario;
    next();
}

// Middleware para verificar permisos específicos
function autorizar(accion) {
    return function(req, res, next) {
        if (!req.usuario) {
            return res.status(401).json({ 
                error: 'Usuario no autenticado' 
            });
        }
        
        if (!verificarPermisos(req.usuario, accion)) {
            return res.status(403).json({ 
                error: 'No tienes permisos para realizar esta acción' 
            });
        }
        
        next();
    };
}

// Middleware para roles específicos
function soloRoles(roles) {
    return function(req, res, next) {
        if (!req.usuario) {
            return res.status(401).json({ 
                error: 'Usuario no autenticado' 
            });
        }
        
        if (!roles.includes(req.usuario.rol)) {
            return res.status(403).json({ 
                error: 'Rol no autorizado para esta acción' 
            });
        }
        
        next();
    };
}

module.exports = {
    autenticar,
    autorizar,
    soloRoles
};
