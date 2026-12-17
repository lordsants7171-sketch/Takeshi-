
#!/data/data/com.termux/files/usr/bin/bash

cd "$HOME/storage/Takeshi-" || exit 1

while true
do
    echo "Iniciando Takeshi Bot..."
    npm start

    echo "Bot encerrado. Reiniciando em 15 segundos..."
    sleep 15
done
