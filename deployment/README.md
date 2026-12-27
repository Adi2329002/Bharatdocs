# Setup Guide
For running your own copy of BharatDocs. To use it, you need none of this. Run all commands from the project's main folder.

## Run Everything with Docker
```bash
cp deployment/.env.example deployment/.env   # fill in AUTH_SECRET and POSTGRES_PASSWORD
docker compose -f deployment/docker-compose.yml up --build
```

Open [http://localhost:3000](http://localhost:3000) and create an account.
nginx is the only public entry point: it passes pages to the frontend, `/api` to the backend and `/live` to live editing.

## AI Features
All are optional, and everything else works without them. Choose the parts you want in `deployment/.env`, for example all of them:

```bash
COMPOSE_PROFILES=translate,ai-gpu,voice
TRANSLATOR_URL=http://translator:8000
OLLAMA_URL=http://ollama:11434
WHISPER_URL=http://whisper:8080
```

| Part | Gives you | Runs on | Download |
| --- | --- | --- | --- |
| `translate` | Translation from English into Assamese, Bengali, Gujarati, Hindi, Kannada, Malayalam, Marathi, Nepali, Odia, Punjabi, Sanskrit, Tamil, Telugu and Urdu | Processor | About 0.2 GB, while the image is built |
| `ai-gpu` | Ask AI and grammar; also translation into English and Sinhala | NVIDIA graphics card | 6.6 GB |
| `ai` | The same as `ai-gpu`. Use only one of the two | Processor, slowly | 6.6 GB |
| `voice` | Voice typing | Processor | 1.6 GB, on first start |

Start the parts, then download the model for Ask AI once (with `ai`, write `ollama` instead of `ollama-gpu`):

```bash
docker compose -f deployment/docker-compose.yml up -d --build
docker compose -f deployment/docker-compose.yml exec ollama-gpu ollama pull gemma4:e4b
```

`gemma4:e4b` is chosen to fit a card with 8 GB of memory. For another model, set `OLLAMA_MODEL`.

**Typing with translation:** choose a language on the Home tab and write in English. A sentence is translated when you end it with `.`, `?` or `!` and a space, or with Enter. The list beside the language switches this to changing only the letters (`namaste` → नमस्ते), or to keeping English.

## Google and Microsoft Sign-In
Both are free. Each button appears once its two values are in `deployment/.env` and the backend is restarted
(`docker compose -f deployment/docker-compose.yml up -d`). Replace `http://localhost:3000` with your `APP_URL`.

**Google:** in the [Google Cloud console](https://console.cloud.google.com/auth/clients), set up the consent screen, then create an OAuth client of type *Web application* with this redirect URI:

```text
http://localhost:3000/api/auth/callback/google
```

Copy its values to `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. While the app is in *Testing*, only the test users you list can sign in; publish it to let everyone in.

**Microsoft:** in the [Microsoft Entra admin center](https://entra.microsoft.com), open *App registrations*, create one for *accounts in any organizational directory and personal Microsoft accounts*, and add this redirect URI of type *Web*:

```text
http://localhost:3000/api/auth/callback/microsoft
```

Copy the *Application (client) ID* to `MICROSOFT_CLIENT_ID`, and the **value** of a new client secret to `MICROSOFT_CLIENT_SECRET`. Secrets expire, so note the date.

People who already have a password account with the same email sign in with the password once, then choose *Connect Google* or *Connect Microsoft* in the account menu.

## Local Development
Requires Node.js 22.12 or newer and a PostgreSQL database.

```bash
npm run setup                          # installs backend and frontend packages
cp backend/.env.example backend/.env   # fill in DATABASE_URL and AUTH_SECRET
npm run dev:backend                    # terminal 1
npm run dev:frontend                   # terminal 2: http://localhost:3000
```

Spelling works in Docker straight away. Without Docker, install `hunspell` and put the dictionaries in `/usr/share/hunspell` (or set `DICTIONARY_DIR`).

To run only the database in Docker, use `docker compose -f deployment/docker-compose.yml up postgres`.
Its user and database are both `bharatdocs`, with the password from `deployment/.env`.

After changing `backend/src/db/schema.ts`, run `npm run db:generate --prefix backend`.

The backend tests need an empty, throwaway database:

```bash
TEST_DATABASE_URL=postgres://user:password@localhost:5432/test npm test --prefix backend
```

## Login Security and Emails
**Two-factor login:** account menu → *Two-factor login*. Scan the QR code with an authenticator app such as Aegis or Google Authenticator, then keep the backup codes safe. The code is asked for after the password; Google and Microsoft sign-in use those companies' own checks instead.
The secrets are encrypted with `AUTH_SECRET`, so changing it later locks out everyone who uses two-factor login.

**Emails:** fill in the `SMTP_` lines and `EMAIL_FROM` in `deployment/.env` and restart. People then have to confirm their address with a link before they can sign in, get an email after every sign-in, and see *Forgot your password?* on the sign-in page. Accounts from before that confirm at their next sign-in, so make sure that emails arrive. To switch on the form on the contact page, set `CONTACT_EMAIL` to the address that should get the messages; the website does not show it. Use the details from your mail provider, and add the SPF and DKIM records it gives you to your domain, or the emails may land in spam.

## Host It on Your Own Domain
For a Proxmox LXC container behind a Cloudflare Tunnel, with `www.example.org` as the example. No port has to be opened on your router, and Cloudflare provides HTTPS.

**1. Create the container.** In Proxmox, make an unprivileged Debian container with 2 cores, 4 GB memory and 20 GB disk (4 cores, 12 GB and 50 GB with all AI features). Docker needs two extra features, set on the Proxmox host (replace `101` with your container's number):

```bash
pct set 101 --features nesting=1,keyctl=1
pct reboot 101
```

Proxmox itself recommends a virtual machine for Docker. A container usually works, but keep Proxmox updated, and use a VM if Docker refuses to start.

**2. Install Docker and the app,** inside the container:

```bash
apt update && apt install -y curl git
curl -fsSL https://get.docker.com | sh
git clone https://github.com/Adi2329002/Bharatdocs.git && cd Bharatdocs
cp deployment/.env.example deployment/.env
```

**3. Create the tunnel.** The domain has to use Cloudflare's name servers. In [Cloudflare Zero Trust](https://one.dash.cloudflare.com), create a tunnel of type *Cloudflared* and copy its token (the long text after `--token`). Add a public hostname to it:

| Field | Value |
| --- | --- |
| Hostname | `www.example.org` |
| Service | `HTTP`, `nginx:8080` |

Use exactly port 8080: that is where nginx reads the visitor's real address from Cloudflare, which the sign-in limit needs. To make `example.org` work too, add a redirect rule to `https://www.example.org` in Cloudflare.

**4. Fill in `deployment/.env`:**

```bash
AUTH_SECRET=         # openssl rand -hex 32
POSTGRES_PASSWORD=   # openssl rand -hex 32
APP_URL=https://www.example.org
COLLAB_PUBLIC_URL=wss://www.example.org/live
HTTP_PORT=127.0.0.1:3000
COMPOSE_PROFILES=tunnel   # add the AI parts here, such as tunnel,translate
TUNNEL_TOKEN=        # from step 3
```

**5. Start it:**

```bash
docker compose -f deployment/docker-compose.yml up -d --build
```

If you use Google or Microsoft sign-in, add the redirect addresses with your domain, such as `https://www.example.org/api/auth/callback/google`.

**Back up the database** regularly, and keep a copy of `deployment/.env` somewhere safe:

```bash
docker compose -f deployment/docker-compose.yml exec -T postgres pg_dump -U bharatdocs bharatdocs | gzip > bharatdocs-$(date +%F).sql.gz
```

### Use the Graphics Card
Only for `ai-gpu`, with an NVIDIA card. For a container, the driver goes on the Proxmox host, and the container gets the same version without the kernel part.

1. On the Proxmox host, install the NVIDIA driver, check that `nvidia-smi` lists the card, then pass the card to the container. If a `/dev/nvidia-uvm` file is missing, run `nvidia-modprobe -u -c=0` first; the files must exist before the container starts, also after a reboot.

   ```bash
   pct set 101 --dev0 /dev/nvidia0 --dev1 /dev/nvidiactl --dev2 /dev/nvidia-uvm --dev3 /dev/nvidia-uvm-tools
   pct reboot 101
   ```

2. Inside the container, install **the same driver version** with NVIDIA's `.run` file and the option `--no-kernel-module`, and check `nvidia-smi` again.
3. Inside the container, install the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html), then connect it to Docker:

   ```bash
   nvidia-ctk runtime configure --runtime=docker
   nvidia-ctk config --set nvidia-container-cli.no-cgroups=true --in-place   # for unprivileged containers
   systemctl restart docker
   docker run --rm --gpus all ubuntu nvidia-smi   # should list the card
   ```

### Automatic Updates
Every push to `main` is checked by GitHub Actions (`.github/workflows/ci-cd.yml`): types, tests, a full start of the site, and real translations. Only if everything passes are the images published to GitHub's registry. Your server looks for them every few minutes, so GitHub never needs access to your server.

1. Push to `main` and wait until the run in the repository's *Actions* tab is green.
2. On GitHub, open your profile → *Packages*. If the three `bharatdocs-` packages are private, make them public in their settings, or run `docker login ghcr.io` on the server.
3. On the server, run `deployment/update.sh` once by hand. Then add it to `crontab -e`, with your own path:

   ```text
   */5 * * * * /root/Bharatdocs/deployment/update.sh >> /var/log/bharatdocs-update.log 2>&1
   ```

Before each update the script saves the database to `deployment/backups/` and keeps the newest 7. Do not edit the code on the server, or updates stop. From then on, start the site by hand without `--build`.

To go back, first remove the line from `crontab -e`, set `IMAGE_TAG` in `deployment/.env` to an earlier commit from the *Actions* tab, and run `docker compose -f deployment/docker-compose.yml up -d --no-build`. If the newer version changed the database, restore the backup too.

### Before inviting the public
Set up emails (see above). Without them, addresses are not confirmed, and someone can register with one they do not own.
