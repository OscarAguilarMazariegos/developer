
document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');

    const loadingDiv = document.getElementById('loading');
    const form = document.getElementById('update-form');
    const successMessage = document.getElementById('success-message');
    const errorMessage = document.getElementById('error-message');

    if (!token) {
        loadingDiv.style.display = 'none';
        errorMessage.style.display = 'block';
        return;
    }

    document.getElementById('token').value = token;

    try {
        // Asumimos que existirá un endpoint GET /api/clientes/datos-por-token
        const response = await fetch(`/api/clientes/datos-por-token?token=${token}`);
        
        if (!response.ok) {
            throw new Error('Token inválido o expirado');
        }

        const cliente = await response.json();

        // Rellenar el formulario
        document.getElementById('nombre').value = cliente.nombre;
        document.getElementById('email').value = cliente.email;
        document.getElementById('telefono').value = cliente.telefono || '';

        // Mostrar el formulario
        loadingDiv.style.display = 'none';
        form.style.display = 'block';

    } catch (error) {
        loadingDiv.style.display = 'none';
        errorMessage.style.display = 'block';
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const updatedData = {
            token: document.getElementById('token').value,
            nombre: document.getElementById('nombre').value,
            email: document.getElementById('email').value,
            telefono: document.getElementById('telefono').value
        };
        
        try {
            // Asumimos que existirá un endpoint POST /api/clientes/actualizar-por-token
            const updateResponse = await fetch('/api/clientes/actualizar-por-token', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updatedData)
            });

            if (!updateResponse.ok) {
                throw new Error('No se pudo actualizar la información.');
            }

            form.style.display = 'none';
            successMessage.style.display = 'block';

        } catch (error) {
            form.style.display = 'none';
            errorMessage.style.display = 'block';
        }
    });
});

