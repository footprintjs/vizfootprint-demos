# npm: what one install brings

`axios.json` holds what `npm install axios` brought on the day it was asked: 26 packages, and which of
them needs which. The page [What comes with one install](../../web/site/install/README.md) reads it.

| in the file | what it is |
|---|---|
| `asked`, `registry`, `retrievedAt` | the package that was asked for, where, and when. So there is no `PROVENANCE.json` beside it |
| `packages` | name, version, the day that version was published, the size and the number of files after unpacking, and the licence |
| `needs` | pairs: the first package lists the second one among its dependencies, or among the ones it wants beside it |

## Where it comes from

[`fetch.mjs`](fetch.mjs) runs `npm install` in an empty folder, for the lock file only. So npm itself decides
which versions belong together, and nothing is downloaded or run. Then it asks the public registry,
<https://registry.npmjs.org/>, for the date and the size of each version.

```sh
npm run data:npm              # axios
npm run data:npm -- express   # another package, into a file of its own
```

It stops and says why where one list would not be true or not whole: when a package comes in two versions, since
the page tells packages apart by name, when some of them are for one kind of computer only, and when nothing in
the list says why a package came.

A newer answer has other versions, and maybe other packages. The tests of the page hold the numbers it says
today, so they ask for a look after a new fetch.

## What it says, and what it does not

- **`null` is "the registry does not say".** Two of the packages have no size there. The page never counts
  them as nothing: a sum with one of them in it is called "or more".
- **The size is that of the files on disk.** It is not what a browser would load from an app built with them.
- **A lock file is one answer.** With other packages in the same project npm may choose other versions, and
  share more or fewer of them.
- **Only facts about the packages are here**, and none of their code. Each package belongs to its authors and
  has the licence named beside it. Neither npm nor the authors made or checked this demo.
